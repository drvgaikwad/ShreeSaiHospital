import test from "node:test";
import assert from "node:assert/strict";
import { compareReviewedDocumentFacts } from "../lib/documents/document-comparison";

test("comparison ignores pending/rejected values and non-comparable personal fields", () => {
  const result = compareReviewedDocumentFacts([
    { fieldType: "ULPIN", value: "MH12AB3456789012", reviewStatus: "ACCEPTED" },
    { fieldType: "PERSON_NAME", value: "Private Name", reviewStatus: "ACCEPTED" },
    { fieldType: "DATE", value: "14/06/2024", reviewStatus: "PENDING" }
  ], [
    { fieldType: "ULPIN", value: "MH12AB3456789012", reviewStatus: "CORRECTED" },
    { fieldType: "PERSON_NAME", value: "Other Private Name", reviewStatus: "ACCEPTED" },
    { fieldType: "DATE", value: "14/06/2024", reviewStatus: "REJECTED" }
  ]);
  assert.deepEqual(result, [{
    fieldType: "ULPIN", outcome: "MATCH",
    leftValues: ["MH12AB3456789012"], rightValues: ["MH12AB3456789012"]
  }]);
});

test("comparison preserves identifiers as strings and reports changed or one-sided facts", () => {
  const result = compareReviewedDocumentFacts([
    { fieldType: "SURVEY_OR_GAT_NUMBER", value: "001/2", reviewStatus: "ACCEPTED" },
    { fieldType: "REGISTRATION_NUMBER", value: "123/2020", reviewStatus: "ACCEPTED" }
  ], [
    { fieldType: "SURVEY_OR_GAT_NUMBER", value: "1/2", reviewStatus: "ACCEPTED" },
    { fieldType: "DATE", value: "14/06/2024", reviewStatus: "CORRECTED" }
  ]);
  assert.equal(result.find((item) => item.fieldType === "SURVEY_OR_GAT_NUMBER")?.outcome, "CHANGED");
  assert.equal(result.find((item) => item.fieldType === "REGISTRATION_NUMBER")?.outcome, "ONLY_IN_LEFT");
  assert.equal(result.find((item) => item.fieldType === "DATE")?.outcome, "ONLY_IN_RIGHT");
});

test("comparison treats case and unicode compatibility variants as equal without coercing numbers", () => {
  const result = compareReviewedDocumentFacts(
    [{ fieldType: "DOCUMENT_TYPE", value: "Index Ⅱ", reviewStatus: "ACCEPTED" }],
    [{ fieldType: "DOCUMENT_TYPE", value: "INDEX II", reviewStatus: "ACCEPTED" }]
  );
  assert.equal(result[0].outcome, "MATCH");
});
