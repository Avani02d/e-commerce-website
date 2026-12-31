import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SUGGESTED_QUESTIONS } from "../../server/controllers/aiController.js";
import { demoCatalog } from "../../server/services/catalogSeed.js";
import { searchProductsHybrid } from "../../server/services/searchService.js";
import { SUGGESTED_SEARCHES } from "../src/utils/suggestions.js";

// Products without all their images are not on sale, so a suggestion may not depend on them.
const onSale = demoCatalog({ includeIncomplete: false });

describe("suggested searches", () => {
  for (const text of [...SUGGESTED_SEARCHES, ...SUGGESTED_QUESTIONS]) {
    it(`finds something: ${text}`, () => assert.ok(searchProductsHybrid(onSale, text).results.length > 0));
  }
});
