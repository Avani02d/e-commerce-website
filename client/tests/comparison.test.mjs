import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { listWords, rankByPriorities } from "../src/utils/comparison.js";
import { pickFeatured, pickShowcase, responsiveImage } from "../src/utils/productMedia.js";

const priorities = [
  { key: "price", label: "Lower price", scores: { a: 1, b: 0, c: 0.5 }, unknown: [] },
  { key: "battery_h", label: "Battery life", scores: { a: 0, b: 1, c: 0 }, unknown: ["c"] }
];

describe("comparison priorities", () => {
  it("recommends nothing until the shopper chooses", () => assert.equal(rankByPriorities(priorities, [], ["a", "b"]), null));
  it("follows one choice, averages several and reports ties", () => {
    assert.deepEqual(rankByPriorities(priorities, ["battery_h"], ["a", "b", "c"]).bestIds, ["b"]);
    const both = rankByPriorities(priorities, ["price", "battery_h"], ["a", "b", "c"]);
    assert.deepEqual(both.bestIds, ["a", "b"]);
    assert.equal(both.ranking.at(-1).score, 25);
    assert.equal(both.ranking.at(-1).parts[1].unknown, true);
  });
  it("writes lists in words", () => assert.equal(listWords(["A", "B", "C"]), "A, B and C"));
});

describe("catalog images", () => {
  it("offers every imported width and leaves older images alone", () => {
    const made = responsiveImage({ url: "/images/products/x/x-1-800.webp", widths: [480, 800, 1024] }, "50vw");
    assert.equal(made.srcSet, "/images/products/x/x-1-480.webp 480w, /images/products/x/x-1-800.webp 800w, /images/products/x/x-1-1024.webp 1024w");
    assert.deepEqual(responsiveImage({ url: "/images/products/old-1.webp" }, "50vw"), { src: "/images/products/old-1.webp" });
  });
  it("features one finished product per family first", () => {
    const p = (id, family, ready = true) => ({ id, family, name: id, catalogKey: id, images: ready ? [{ url: "/x.webp" }] : [] });
    assert.deepEqual(pickFeatured([p("m1", "mugs"), p("m2", "mugs"), p("t1", "totes", false), p("s1", "sneakers")], 3).map((x) => x.id), ["m1", "s1", "m2"]);
  });
  it("prefers products with a 3D view over newer ones of the same kind", () => {
    const p = (catalogKey, family) => ({ id: catalogKey, catalogKey, family, images: [{ url: `/${catalogKey}.webp` }] });
    const items = [p("long-arm-task-lamp", "desk-lamps"), p("zip-work-tote", "totes"), p("shelf-bluetooth-speaker", "speakers"), p("palm-bluetooth-speaker", "speakers"), p("minimal-desk-lamp", "desk-lamps"), p("studio-wireless-headphones", "headphones")];
    const picked = pickShowcase(items, items.at(-1)).map((x) => x.id);
    assert.deepEqual(picked, ["palm-bluetooth-speaker", "minimal-desk-lamp", "zip-work-tote"]);
  });
});
