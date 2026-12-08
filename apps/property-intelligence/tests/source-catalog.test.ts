import test from "node:test";
import assert from "node:assert/strict";
import { MAHARASHTRA_SOURCES, getMaharashtraSourceCatalog } from "../lib/sources/maharashtra-catalog";

test("Maharashtra source catalogue contains distinct revenue, registration and map sources", () => {
  const ids = MAHARASHTRA_SOURCES.map((source) => source.id);
  assert.ok(ids.includes("MH_MAHABHUMI_GATEWAY"));
  assert.ok(ids.includes("MH_IGR_ESEARCH"));
  assert.ok(ids.includes("MH_IGR_INDEX_I_MANUAL"));
  assert.ok(ids.includes("MH_BHUNAKASHA"));
});

test("all researched government sources remain disconnected by default", () => {
  assert.ok(MAHARASHTRA_SOURCES.length >= 5);
  assert.ok(MAHARASHTRA_SOURCES.every((source) => source.liveConnector === false));
  assert.equal(getMaharashtraSourceCatalog().liveConnectorCount, 0);
});

test("IGR online search does not claim person-name search support", () => {
  const igr = MAHARASHTRA_SOURCES.find((source) => source.id === "MH_IGR_ESEARCH");
  assert.ok(igr);
  assert.equal(igr.searchKeys.includes("PERSON_NAME"), false);
  assert.match(igr.limitations.join(" "), /does not search by a person's name/i);
});

test("manual Index I name search is explicitly separate from online e-Search", () => {
  const indexI = MAHARASHTRA_SOURCES.find((source) => source.id === "MH_IGR_INDEX_I_MANUAL");
  assert.ok(indexI);
  assert.equal(indexI.searchKeys.includes("PERSON_NAME"), true);
  assert.equal(indexI.liveConnector, false);
  assert.match(indexI.accessMethod, /Sub-Registrar Office application/i);
});

test("every source declares official evidence and a permission limitation", () => {
  for (const source of MAHARASHTRA_SOURCES) {
    assert.match(source.officialUrl, /^https:\/\//);
    assert.match(source.evidenceUrl, /^https:\/\//);
    assert.ok(source.permissionNote.length > 20);
    assert.ok(source.limitations.length > 0);
  }
});
