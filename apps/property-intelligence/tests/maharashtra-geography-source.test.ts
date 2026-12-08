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
  assert.match(source.permissionNote, /HTTP transport/i);
});
