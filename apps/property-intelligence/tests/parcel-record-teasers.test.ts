import test from "node:test";
import assert from "node:assert/strict";
import { buildParcelRecordTeasers } from "../lib/discovery/parcel-record-teasers";

test("parcel teaser deduplicates records and exposes only locality plus availability", () => {
  const teasers = buildParcelRecordTeasers([
    { parcelId: "secret-parcel-1", villageName: "Demo", talukaName: "Taluka", districtName: "District", stateName: "Maharashtra", indexedRecordCount: 2 },
    { parcelId: "secret-parcel-1", villageName: "Demo", talukaName: "Taluka", districtName: "District", stateName: "Maharashtra", indexedRecordCount: 1 },
    { parcelId: "secret-parcel-2", villageName: "Other", indexedRecordCount: 1 }
  ]);
  assert.equal(teasers.length, 2);
  assert.equal(teasers[0].indexedRecordCount, 3);
  const serialized = JSON.stringify(teasers);
  for (const forbidden of ["secret-parcel", "surveyNumber", "ulpin", "sourceRecordId", "documentReference", "partyRole"]) {
    assert.equal(serialized.includes(forbidden), false);
  }
  assert.equal(teasers[0].teaser, true);
});
