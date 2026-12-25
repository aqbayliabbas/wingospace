// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { guidePayment } from "../lib/guide-payment.server";

const origin = "https://example.org";
const config = {
  WINGO_SITE_URL: origin, CHARGILY_SECRET_KEY: "mock", CHARGILY_MODE: "live",
  GUIDE_AR_URL: "https://example.org/private.pdf",
  CHARGILY_PRICE_AR: "arabic_price",
};
const order = {
  id: "checkout123", checkout_url: "https://pay.chargily.net/checkouts/checkout123/pay",
  amount: 3200, currency: "dzd", livemode: true, status: "paid",
};
const pdf = () => new Response("guide", { headers: { "Content-Type": "application/pdf" } });
const start = (revision = "") => new Request(origin + "/api/guide/checkout", {
  method: "POST", headers: { origin, "Content-Type": "application/json" },
  body: JSON.stringify({ lang: "ar", amount: 1, price: "forged", revision }),
});
afterEach(() => vi.unstubAllGlobals());

it.each(["fr", "ar"])("only returns an authenticated active %s dashboard link", async lang => {
  const settings = { ...config, CHARGILY_LINK_ID_FR: "fr_example", CHARGILY_LINK_ID_AR: "ar_example" };
  const id = lang + "_example";
  const url = "https://pay.chargily.dz/payment-links/" + id;
  const link = { id, url, active: 1, livemode: true };
  const mock = vi.fn().mockResolvedValueOnce(Response.json(link))
    .mockResolvedValueOnce(Response.json({ ...link, active: 0 }))
    .mockResolvedValueOnce(Response.json({ ...link, url: url.replace("pay.chargily.dz", "example.org") }));
  vi.stubGlobal("fetch", mock);
  const read = () => guidePayment(new Request(origin + "/api/guide/product?lang=" + lang), settings);
  expect(await (await read()).json()).toEqual({ paymentUrl: url, test: false });
  expect(mock.mock.calls[0]![0]).toBe("https://pay.chargily.net/api/v2/payment-links/" + id);
  expect((await read()).status).toBe(503);
  expect((await read()).status).toBe(503);
});

it("blocks live checkout on local HTTP", async () => {
  const local = "http://localhost:8080";
  const response = await guidePayment(new Request(local + "/api/guide/checkout", {
    method: "POST", headers: { origin: local, "Content-Type": "application/json" },
    body: JSON.stringify({ lang: "fr" }),
  }), { ...config, WINGO_SITE_URL: local });
  expect(response.status).toBe(503);
});

it("resolves Drive viewer links and rejects sign-in pages before contacting Chargily", async () => {
  const mock = vi.fn().mockResolvedValueOnce(new Response("Sign in", { headers: { "Content-Type": "text/html" } }));
  vi.stubGlobal("fetch", mock);
  const response = await guidePayment(start(), {
    ...config, GUIDE_AR_URL: "https://drive.google.com/file/d/demo-id/view?usp=sharing",
  });
  expect(response.status).toBe(503);
  expect(mock).toHaveBeenCalledTimes(1);
  expect(mock.mock.calls[0]![0]).toBe("https://drive.usercontent.google.com/download?id=demo-id&export=download&confirm=t");
});

it("blocks unconfigured sales", async () => {
  expect((await guidePayment(start(), {})).status).toBe(503);
  expect((await guidePayment(start(), { ...config, GUIDE_AR_URL: "" })).status).toBe(503);
});

const price = () => Response.json({ id: "arabic_price", product_id: "guide", livemode: true, amount: 3200, currency: "dzd" });
const product = () => Response.json({ id: "guide", name: "Wingo AR", livemode: true });

it("refuses a stale price before checkout", async () => {
  const mock = vi.fn().mockResolvedValueOnce(pdf()).mockResolvedValueOnce(price()).mockResolvedValueOnce(product());
  vi.stubGlobal("fetch", mock);
  expect((await guidePayment(start("old"), config)).status).toBe(409);
  expect(mock).toHaveBeenCalledTimes(3);
});

it("checks the signed browser session and paid amount before streaming the selected PDF", async () => {
  const mock = vi.fn().mockResolvedValueOnce(price()).mockResolvedValueOnce(product())
    .mockResolvedValueOnce(pdf()).mockResolvedValueOnce(price()).mockResolvedValueOnce(product()).mockResolvedValueOnce(Response.json(order));
  vi.stubGlobal("fetch", mock);
  const offer = await (await guidePayment(new Request(origin + "/api/guide/product?lang=ar"), config)).json();
  expect(offer).toEqual({ name: "Wingo AR", amount: 3200, revision: expect.any(String) });
  expect(mock.mock.calls[0]![0]).toBe("https://pay.chargily.net/api/v2/prices/arabic_price");
  expect(mock.mock.calls[1]![0]).toBe("https://pay.chargily.net/api/v2/products/guide");
  const response = await guidePayment(start(offer.revision), config);
  const data = JSON.parse(mock.mock.calls[5]![1].body);
  expect(data.items).toEqual([{ price: "arabic_price", quantity: 1 }]);
  expect(data.amount).toBeUndefined();
  const cookie = response.headers.get("set-cookie")!.split(";")[0]!;
  const download = (value: string) => guidePayment(new Request(origin + "/api/guide/download" +
    new URL(data.success_url).search, { headers: { cookie: value } }), config);
  expect((await download(cookie.replace(".ar.", ".fr."))).status).toBe(403);
  mock.mockResolvedValueOnce(Response.json({ ...order, status: "pending" }));
  expect((await download(cookie)).status).toBe(409);
  mock.mockResolvedValueOnce(Response.json({ ...order, amount: 1 }));
  expect((await download(cookie)).status).toBe(403);
  mock.mockResolvedValueOnce(Response.json(order)).mockResolvedValueOnce(pdf());
  expect(await (await download(cookie)).text()).toBe("guide");
  expect(mock.mock.calls.at(-1)![0]).toBe(config.GUIDE_AR_URL);
});
