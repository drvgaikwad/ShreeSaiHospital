import test from "node:test";
import assert from "node:assert/strict";
import { buildPersonCandidateTeasers } from "../lib/discovery/person-candidate-teasers";

test("person discovery teasers deduplicate parcels and expose locality only", () => {
  const teasers = buildPersonCandidateTeasers([
    { parcelId: "internal-1", villageName: "Waghbil", talukaName: "Thane", districtName: "Thane", stateName: "Maharashtra" },
    { parcelId: "internal-1", villageName: "Waghbil" },
    { parcelId: "internal-2", villageName: "Manpada" }
  ]);
  assert.equal(teasers.length, 2);
  assert.equal(teasers[0].candidateNumber, 1);
  assert.equal(teasers[0].parcel.village.name, "Waghbil");
  const serialized = JSON.stringify(teasers);
  for (const forbidden of ["internal-1", "internal-2", "surveyNumber", "ulpin", "personId", "partyRole", "sourceRecordId"]) {
    assert.equal(serialized.includes(forbidden), false);
  }
  assert.notEqual(teasers[0].recordId, teasers[1].recordId);
});
