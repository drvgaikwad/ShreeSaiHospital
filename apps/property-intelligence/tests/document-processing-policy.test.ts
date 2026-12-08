import test from "node:test";
import assert from "node:assert/strict";
import {
  canTransitionOcrJob,
  isBoundedOcrPageSet,
  classifyPropertyDocument,
  nextFieldReviewStatus,
  validateExtractedField
} from "../lib/documents/document-processing-policy";

test("classifies common Maharashtra record types from corroborating labels", () => {
  const sevenTwelve = classifyPropertyDocument([
    { pageNumber: 1, text: "गाव नमुना ७/१२\nअधिकार अभिलेख\nSurvey No. 18" }
  ]);
  assert.equal(sevenTwelve.documentType, "MAHARASHTRA_7_12");
  assert.equal(sevenTwelve.confidence, "HIGH");

  const indexTwo = classifyPropertyDocument([
    { pageNumber: 1, text: "INDEX II\nRegistration particulars" }
  ]);
  assert.equal(indexTwo.documentType, "INDEX_II");
});

test("ambiguous or unrecognised documents remain OTHER/LOW", () => {
  assert.deepEqual(classifyPropertyDocument([{ pageNumber: 1, text: "Some unrelated scanned page" }]), {
    documentType: "OTHER", confidence: "LOW", matchedTerms: [], pageNumber: null, evidence: ""
  });
  const ambiguous = classifyPropertyDocument([
    { pageNumber: 1, text: "Property Card and Index II" }
  ]);
  assert.equal(ambiguous.confidence, "LOW");
});

test("OCR job state transitions are constrained", () => {
  assert.equal(canTransitionOcrJob("QUEUED", "PROCESSING"), true);
  assert.equal(canTransitionOcrJob("PROCESSING", "NEEDS_REVIEW"), true);
  assert.equal(canTransitionOcrJob("NEEDS_REVIEW", "COMPLETED"), true);
  assert.equal(canTransitionOcrJob("COMPLETED", "PROCESSING"), false);
  assert.equal(canTransitionOcrJob("CANCELLED", "QUEUED"), false);
});

test("extracted values are bounded and field-specific validated", () => {
  const base = { fieldType: "ULPIN", value: "MH12AB3456789012", pageNumber: 1, evidence: "ULPIN: MH12AB3456789012", confidence: 0.9 };
  assert.equal(validateExtractedField(base), true);
  assert.equal(validateExtractedField({ ...base, value: "bad" }), false);
  assert.equal(validateExtractedField({ ...base, pageNumber: 0 }), false);
  assert.equal(validateExtractedField({ ...base, confidence: 1.1 }), false);
  assert.equal(validateExtractedField({ ...base, fieldType: "DATE", value: "31/02/2024" }), false);
  assert.equal(validateExtractedField({ ...base, fieldType: "DATE", value: "29/02/2024" }), true);
  assert.equal(validateExtractedField({ ...base, fieldType: "DATE", value: "२९/०२/२०२४" }), true);
  assert.equal(validateExtractedField({ ...base, fieldType: "DATE", value: "2024-99-99" }), false);
});

test("review decisions map to explicit audit states", () => {
  assert.equal(nextFieldReviewStatus("ACCEPT"), "ACCEPTED");
  assert.equal(nextFieldReviewStatus("CORRECT"), "CORRECTED");
  assert.equal(nextFieldReviewStatus("REJECT"), "REJECTED");
});

test("OCR page input is bounded and rejects duplicate or oversized pages", () => {
  assert.equal(isBoundedOcrPageSet([{ pageNumber: 1, text: "short page" }]), true);
  assert.equal(isBoundedOcrPageSet([{ pageNumber: 1, text: "one" }, { pageNumber: 1, text: "duplicate" }]), false);
  assert.equal(isBoundedOcrPageSet([{ pageNumber: 1, text: "x".repeat(200_001) }]), false);
  assert.equal(isBoundedOcrPageSet(Array.from({ length: 501 }, (_, i) => ({ pageNumber: i + 1, text: "" }))), false);
});
