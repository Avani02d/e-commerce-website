import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const clientDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

describe("Client API and security regression checks", () => {
  it("never sends a client-supplied payment amount in paymentApi.createOrder", () => {
    const apiSource = fs.readFileSync(path.join(clientDir, "src/services/api.js"), "utf8");
    assert.match(apiSource, /createOrder:\s*\(token,\s*orderId\)/);
    assert.doesNotMatch(apiSource, /amountInPaise/);
    assert.match(apiSource, /error\.status\s*=\s*response\.status/);
  });

  it("uses order-first checkout flow and handles mock signatures cleanly", () => {
    const appSource = fs.readFileSync(path.join(clientDir, "src/App.jsx"), "utf8");
    const orderIdx = appSource.indexOf("orderApi.create(");
    const payIdx = appSource.indexOf("paymentApi.createOrder(");
    assert.ok(orderIdx > 0 && payIdx > orderIdx, "orderApi.create must run before paymentApi.createOrder");
    assert.match(appSource, /payment\.mockSignature/);
    assert.match(appSource, /Sort products/);
  });

  it("preserves session on transient outages in AuthContext", () => {
    const authSource = fs.readFileSync(path.join(clientDir, "src/context/AuthContext.jsx"), "utf8");
    assert.match(authSource, /error\?\.status === 401 \|\| error\?\.status === 403/);
  });

  it("preserves Content-Type header on authenticated requests in api.js", () => {
    const apiSource = fs.readFileSync(path.join(clientDir, "src/services/api.js"), "utf8");
    assert.match(apiSource, /const\s*\{\s*headers,\s*\.\.\.rest\s*\}\s*=\s*options/);
    assert.match(apiSource, /\.\.\.rest,\s*headers:\s*\{\s*"Content-Type":\s*"application\/json",\s*\.\.\.headers\s*\}/);
  });

  it("includes production dist build with root mount point and no leaked secrets", () => {
    const distIndex = path.join(clientDir, "dist/index.html");
    assert.ok(fs.existsSync(distIndex), "client/dist/index.html should exist after build");
    const html = fs.readFileSync(distIndex, "utf8");
    assert.match(html, /id="root"/);
    const assetsDir = path.join(clientDir, "dist/assets");
    for (const file of fs.readdirSync(assetsDir)) {
      if (file.endsWith(".js")) {
        const content = fs.readFileSync(path.join(assetsDir, file), "utf8");
        assert.doesNotMatch(content, /RAZORPAY_KEY_SECRET|OPENAI_API_KEY|JWT_SECRET|MONGO_URI/);
      }
    }
  });
});
