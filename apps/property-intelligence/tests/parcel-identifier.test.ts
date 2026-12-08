import test from "node:test";
import assert from "node:assert/strict";
import { validateImportBatch, hashImportRecord } from "../lib/ingestion/contract";

function batch(ulpin: string) {
  return validateImportBatch({
    sourceRegistryId: "approved-maharashtra-source",
    accessMethod: "OFFICIAL_API",
    retrievedAt: "2026-12-08T10:00:00.000Z",
    records: [{
      externalRecordKey: "parcel-record-1",
      recordType: "REVENUE_RECORD",
      stateCode: "MH",
      district: "Pune",
      taluka: "Haveli",
      village: "Example village",
      surveyNumber: "123",
      ulpin,
      parties: []
    }]
  });
}

test("preserves Maharashtra-style numeric parcel identifiers as strings", () => {
  const value = "12345678901";
  assert.equal(batch(value).records[0].ulpin, value);
});

test("preserves alphanumeric ULPIN values without numeric coercion", () => {
  const value = "MH12AB3456789012";
  assert.equal(batch(value).records[0].ulpin, value);
});

test("includes ULPIN in source-record version hashing", () => {
  const first = batch("12345678901").records[0];
  const second = batch("12345678902").records[0];
  assert.notEqual(hashImportRecord(first), hashImportRecord(second));
});

test("allows legacy parcels with no ULPIN and does not fabricate one", () => {
  const legacy = validateImportBatch({
    sourceRegistryId: "approved-maharashtra-source",
    accessMethod: "OFFICIAL_API",
    retrievedAt: "2026-12-08T10:00:00.000Z",
    records: [{
      externalRecordKey: "legacy-record",
      recordType: "REVENUE_RECORD",
      stateCode: "MH",
      district: "Pune",
      taluka: "Haveli",
      village: "Example village",
      surveyNumber: "123",
      parties: []
    }]
  });
  assert.equal(legacy.records[0].ulpin, undefined);
});

test("requires survey linkage when a ULPIN is imported", () => {
  assert.throws(() => validateImportBatch({
    sourceRegistryId: "approved-maharashtra-source",
    accessMethod: "OFFICIAL_API",
    retrievedAt: "2026-12-08T10:00:00.000Z",
    records: [{
      externalRecordKey: "ulpin-only",
      recordType: "REVENUE_RECORD",
      stateCode: "MH",
      district: "Pune",
      taluka: "Haveli",
      village: "Example village",
      ulpin: "12345678901",
      parties: []
    }]
  }), /requires surveyNumber when ULPIN is supplied/);
});
