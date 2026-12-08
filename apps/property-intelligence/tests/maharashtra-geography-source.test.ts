import test from "node:test";
import assert from "node:assert/strict";
import { MAHARASHTRA_SOURCES } from "../lib/sources/maharashtra-catalog";

test("Common Village Master is listed as a separate Maharashtra geography source", () => {
  const source = MAHARASHTRA_SOURCES.find(item => item.id === "MH_COMMON_VILLAGE_MASTER");
  assert.ok(source);
  assert.equal(source.liveConnector, false);
  assert.ok(source.searchKeys.includes("DISTRICT"));
  assert.ok(source.searchKeys.includes("TALUKA"));
  assert.ok(source.searchKeys.includes("VILLAGE"));
  assert.ok(source.recordTypes.includes("LGD district, taluka and village codes"));
  assert.match(source.permissionNote, /ALLOW_MH_MASTER_HTTP=true/i);
  assert.ok(source.limitations.some(note => /plain HTTP/i.test(note)));
});

test("Mahabhunakasha remains a review-only map source, not a live geometry feed", () => {
  const source = MAHARASHTRA_SOURCES.find(item => item.id === "MH_BHUNAKASHA");
  assert.ok(source);
  assert.equal(source.liveConnector, false);
  assert.equal(source.status, "ACCESS_REVIEW_REQUIRED");
  assert.ok(source.limitations.some(note => /bulk-data API/i.test(note)));
});
