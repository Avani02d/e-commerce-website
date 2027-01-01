import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { rupees as server } from "../../server/services/money.js";
import { rupees } from "../src/utils/money.js";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src");

it("writes paise with two decimals and whole rupees without any, in the shop and in the API", () => {
  const cases = [[699, "₹699"], [629.1, "₹629.10"], [69.9, "₹69.90"], [66.633, "₹66.63"], [0.1 + 0.2, "₹0.30"], [1999.999, "₹2,000"], [524131, "₹5,24,131"], [124999.5, "₹1,24,999.50"], [0, "₹0"], [undefined, "₹0"]];
  for (const [value, text] of cases) {
    assert.equal(rupees(value), text);
    assert.equal(server(value), text);
  }
});

it("has one money format: no component writes amounts itself", () => {
  const files = fs.readdirSync(SRC, { recursive: true }).filter((f) => /\.jsx?$/.test(f) && !f.endsWith("money.js"));
  const own = files.filter((f) => /₹\$?\{[^}]*toLocaleString/.test(fs.readFileSync(path.join(SRC, f), "utf8")));
  assert.deepEqual(own, []);
});
