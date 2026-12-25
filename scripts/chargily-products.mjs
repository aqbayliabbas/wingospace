import { readFile, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import { stripVTControlCharacters } from "node:util";

const mode = process.env.CHARGILY_MODE;
const key = process.env.CHARGILY_SECRET_KEY;
const base = "https://pay.chargily.net" + (mode === "live" ? "" : "/test") + "/api/v2/";

async function list(resource) {
  const rows = [];
  for (let page = 1; ; page++) {
    const response = await fetch(base + resource + "?page=" + page + "&per_page=50", {
      headers: { Authorization: "Bearer " + key, Accept: "application/json" },
      signal: AbortSignal.timeout(15000), redirect: "error",
    });
    if (!response.ok) throw new Error("Chargily " + resource + " HTTP " + response.status);
    const result = await response.json();
    if (!Array.isArray(result.data) || Number(result.current_page) !== page)
      throw new Error("Unexpected Chargily pagination");
    rows.push(...result.data);
    if (page >= result.last_page || !result.next_page_url) return rows;
  }
}

async function main() {
  if (!key || !["test", "live"].includes(mode)) throw new Error("Check CHARGILY_MODE and CHARGILY_SECRET_KEY");
  const original = await readFile(".env", "utf8");
  const [products, prices] = await Promise.all([list("products"), list("prices")]);
  const options = products.flatMap(product => {
    const name = stripVTControlCharacters(String(product.name)).replace(/[\r\n]/g, " ");
    const matches = prices.filter(p => p.product_id === product.id && p.currency === "dzd" &&
      p.livemode === (mode === "live") && Number.isSafeInteger(p.amount) && p.amount > 0 &&
      /^[a-zA-Z0-9_-]+$/.test(p.id));
    if (!matches.length) console.log(name, "— no eligible DZD price");
    return matches.map(p => ({ product: name, DZD: p.amount, price: p.id }));
  });
  console.log("Chargily • " + mode);
  console.table(options.map((item, i) => ({ choice: i + 1, ...item })));
  if (!options.length || process.argv.includes("--list")) return;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    let updated = original;
    for (const lang of ["FR", "AR"]) {
      const choice = await rl.question(lang + " guide — choice number (Enter to keep current): ");
      if (!choice.trim()) continue;
      const item = options[Number(choice) - 1];
      if (!item) throw new Error("Invalid selection. No changes saved.");
      const variable = "CHARGILY_PRICE_" + lang;
      const line = variable + "=" + item.price;
      const pattern = new RegExp("^" + variable + "=.*$", "m");
      updated = pattern.test(updated) ? updated.replace(pattern, line) : updated + "\n" + line + "\n";
      console.log(lang, item.product, item.DZD, "DA");
    }
    if (updated === original || (await rl.question("Save selections to .env? [y/N] ")).trim().toLowerCase() !== "y") return;
    if (await readFile(".env", "utf8") !== original) throw new Error(".env changed. Run again.");
    await writeFile(".env", updated);
    console.log("Saved. Restart the local server and copy the selected price IDs to your hosting settings.");
  } finally {
    rl.close();
  }
}

main().catch(error => {
  console.error("Catalog unavailable:", error.cause?.code ?? error.message);
  process.exitCode = 1;
});
