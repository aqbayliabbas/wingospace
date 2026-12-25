import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

type Settings = Record<string, string | undefined>;
const lifetime = 7 * 86400;
const headers = { "Cache-Control": "private, no-store" };
const reply = (state: string, status = 200) => Response.json({ state }, { status, headers });

function downloadUrl(value: string | undefined) {
  if (!value?.startsWith("https://")) return;
  const url = new URL(value);
  if (url.hostname !== "drive.google.com") return value;
  const id = url.pathname.match(/^\/file\/d\/([\w-]+)/)?.[1] ?? url.searchParams.get("id");
  if (!id || !/^[\w-]+$/.test(id)) return;
  const download = new URL("https://drive.usercontent.google.com/download");
  download.searchParams.set("id", id);
  download.searchParams.set("export", "download");
  download.searchParams.set("confirm", "t");
  const resourceKey = url.searchParams.get("resourcekey");
  if (resourceKey) download.searchParams.set("resourcekey", resourceKey);
  return download.href;
}

export async function guidePayment(request: Request, settings: Settings) {
  const url = new URL(request.url);
  const key = settings["CHARGILY_SECRET_KEY"];
  const live = settings["CHARGILY_MODE"] === "live";
  const api = "https://pay.chargily.net" + (live ? "" : "/test") + "/api/v2";
  const origin = settings["WINGO_SITE_URL"]?.replace(/\/$/, "");
  const catalog = url.pathname === "/api/guide/product" && request.method === "GET";
  if (!key || !origin || url.origin !== origin || (!catalog && live && url.protocol !== "https:"))
    return reply("unavailable", 503);
  const sign = (value: string) => createHmac("sha256", key).update(value).digest("hex");
  const provider = async (path: string, body?: object) => {
    const response = await fetch(api + path, {
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", Accept: "application/json" },
      ...(body && { method: "POST", body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(12000),
      redirect: "error",
    });
    if (!response.ok) throw new Error("Chargily request failed");
    return response.json();
  };
  const fileFor = (lang: string) => downloadUrl(settings[lang === "fr" ? "GUIDE_FR_URL" : "GUIDE_AR_URL"]);
  async function offer(lang: string) {
    const id = settings[lang === "fr" ? "CHARGILY_PRICE_FR" : "CHARGILY_PRICE_AR"];
    if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) return;
    const price = await provider("/prices/" + id);
    if (price.id !== id || price.livemode !== live || price.currency !== "dzd" ||
        !Number.isSafeInteger(price.amount) || price.amount <= 0 ||
        typeof price.product_id !== "string" || !/^[a-zA-Z0-9_-]+$/.test(price.product_id)) return;
    const product = await provider("/products/" + price.product_id);
    if (product.id !== price.product_id || product.livemode !== live ||
        typeof product.name !== "string" || !product.name.trim()) return;
    return { id, name: product.name, amount: price.amount, revision: sign(JSON.stringify([id, product.name, price.amount, lang])) };
  }
  try {
    if (catalog) {
      const lang = url.searchParams.get("lang");
      if (lang !== "fr" && lang !== "ar") return reply("invalid", 400);
      // Only use a destination returned by the merchant's authenticated Chargily API.
      const linkId = settings[lang === "fr" ? "CHARGILY_LINK_ID_FR" : "CHARGILY_LINK_ID_AR"];
      if (linkId) {
        if (!/^[a-zA-Z0-9_-]{8,100}$/.test(linkId)) return reply("invalid", 400);
        const link = await provider("/payment-links/" + linkId);
        const target = new URL(link.url);
        if (link.id !== linkId || link.livemode !== live || ![true, 1].includes(link.active) ||
            !["https://pay.chargily.dz", "https://pay.chargily.net", "https://pay.chargily.com"].includes(target.origin) ||
            target.username || target.password || target.search || target.hash ||
            target.pathname !== (live ? "" : "/test") + "/payment-links/" + linkId)
          return reply("unavailable", 503);
        return Response.json({ paymentUrl: target.href, test: !live }, { headers });
      }
      const item = await offer(lang);
      if (!item) return reply("unavailable", 503);
      return Response.json({ name: item.name, amount: item.amount, revision: item.revision }, { headers });
    }
    if (url.pathname === "/api/guide/checkout" && request.method === "POST") {
      if (request.headers.get("origin") !== origin || request.headers.get("content-type") !== "application/json")
        return reply("invalid", 403);
      const { lang, revision } = await request.json();
      if (lang !== "fr" && lang !== "ar") return reply("invalid", 400);
      const file = fileFor(lang);
      if (live) {
        if (!file?.startsWith("https://")) return reply("unavailable", 503);
        // Drive may reject HEAD or return an HTML sign-in page instead of a PDF.
        const check = await fetch(file, { headers: { Range: "bytes=0-4" }, signal: AbortSignal.timeout(12000) });
        await check.body?.cancel();
        if (!check.ok || !check.headers.get("content-type")?.startsWith("application/pdf"))
          return reply("unavailable", 503);
      }
      const item = await offer(lang);
      if (!item) return reply("unavailable", 503);
      if (revision !== item.revision) return reply("changed", 409);
      const ref = randomUUID();
      const back = origin + "/?commande=" + ref;
      const checkout = await provider("/checkouts", {
        items: [{ price: item.id, quantity: 1 }], locale: lang,
        description: item.name,
        success_url: back, failure_url: back + "&echec=1",
      });
      const target = new URL(checkout.checkout_url);
      if (!/^https:\/\/pay\.chargily\.(net|dz|com)$/.test(target.origin) ||
          !/^[a-zA-Z0-9_-]{8,100}$/.test(checkout.id) || checkout.livemode !== live ||
          checkout.amount !== item.amount || checkout.currency !== "dzd")
        return reply("unavailable", 502);
      const data = [checkout.id, lang, Date.now() + lifetime * 1000, item.amount].join(".");
      const cookie = "wingo_" + ref + "=" + data + "." + sign(ref + data);
      return Response.json({ url: target.href, test: !live }, { headers: {
        ...headers, "Set-Cookie": cookie + "; Path=/api/guide/; HttpOnly; SameSite=Lax; Max-Age=" +
          lifetime + (url.protocol === "https:" ? "; Secure" : ""),
      } });
    }
    if (request.method !== "GET" || !["/api/guide/status", "/api/guide/download"].includes(url.pathname))
      return reply("invalid", 404);
    const ref = url.searchParams.get("commande");
    if (!ref || !/^[a-f0-9-]{36}$/.test(ref)) return reply("invalid", 400);
    const cookie = request.headers.get("cookie")?.split(/;\s*/).find(c => c.startsWith("wingo_" + ref + "="));
    const parts = cookie?.split("=")[1]?.split(".") ?? [];
    const mac = parts.pop();
    const [id, lang, expiry, amount] = parts;
    if (!id || !lang || !expiry || !mac || !/^[a-f0-9]{64}$/.test(mac) || Number(expiry) < Date.now() ||
        !timingSafeEqual(Buffer.from(mac), Buffer.from(sign(ref + parts.join(".")))))
      return reply("expired", 403);
    const checkout = await provider("/checkouts/" + id);
    if (checkout.id !== id || checkout.livemode !== live || checkout.amount !== Number(amount ?? 2500) ||
        checkout.currency !== "dzd") return reply("invalid", 403);
    if (checkout.status !== "paid") return reply(checkout.status === "pending" ? "pending" : "failed", 409);
    if (!live) return reply("test");
    if (url.pathname.endsWith("/status")) return Response.json({ state: "paid", lang }, { headers });
    const file = fileFor(lang);
    if (!file?.startsWith("https://")) return reply("unavailable", 503);
    const pdf = await fetch(file, { signal: AbortSignal.timeout(60000) });
    if (!pdf.ok || !pdf.headers.get("content-type")?.startsWith("application/pdf"))
      return reply("unavailable", 503);
    return new Response(pdf.body, { headers: {
      ...headers, "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="WingoFlow-' + lang + '.pdf"',
    } });
  } catch {
    return reply("unavailable", 502);
  }
}
