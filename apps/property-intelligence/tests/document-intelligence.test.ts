import test from "node:test";
import assert from "node:assert/strict";
import { analyseOcrPages } from "../lib/documents/document-intelligence";

test("extracts labeled parcel identifiers with page evidence", () => {
  const result = analyseOcrPages([
    { pageNumber: 1, text: "Property Card\nULPIN: MH12AB3456789012\nSurvey No.: 123/4\nDocument No: THN-2024-00981\nDate: 14/06/2024" }
  ]);
  assert.equal(result.identifiers.ulpin[0]?.value, "MH12AB3456789012");
  assert.equal(result.identifiers.ulpin[0]?.pageNumber, 1);
  assert.equal(result.identifiers.surveyOrGatNumber[0]?.value, "123/4");
  assert.equal(result.identifiers.registrationNumber[0]?.value, "THN-2024-00981");
  assert.equal(result.dates[0]?.value, "14/06/2024");
});

test("preserves exact numeric-like and alphanumeric identifiers as strings", () => {
  const result = analyseOcrPages([
    { pageNumber: 2, text: "Bhu-Aadhaar: 001234567890\nGat No: ०१२/३" }
  ]);
  assert.equal(result.identifiers.ulpin[0]?.value, "001234567890");
  assert.equal(result.identifiers.surveyOrGatNumber[0]?.value, "०१२/३");
});

test("uses script hints rather than guessing Hindi versus Marathi", () => {
  const result = analyseOcrPages([
    { pageNumber: 1, text: "मालमत्ता पत्रक Survey No 45" }
  ]);
  assert.deepEqual(result.languageHints, ["MIXED"]);
});

test("returns verification warnings and does not claim legal conclusions", () => {
  const result = analyseOcrPages([]);
  assert.ok(result.warnings.some((warning) => warning.includes("human verification")));
  assert.ok(result.warnings.some((warning) => warning.includes("does not establish")));
  assert.deepEqual(result.languageHints, ["UNKNOWN"]);
});

test("extracts Devanagari dates without transliterating the source value", () => {
  const result = analyseOcrPages([{ pageNumber: 3, text: "दिनांक: १४/०६/२०२४" }]);
  assert.equal(result.dates[0]?.value, "१४/०६/२०२४");
  assert.equal(result.dates[0]?.pageNumber, 3);
});
