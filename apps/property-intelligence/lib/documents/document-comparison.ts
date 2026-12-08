export type ReviewedFactStatus = "ACCEPTED" | "CORRECTED" | "PENDING" | "REJECTED";
export type ReviewedDocumentFact = {
  fieldType: string;
  value: string;
  reviewStatus: ReviewedFactStatus;
};

export type DocumentFactComparison = {
  fieldType: string;
  outcome: "MATCH" | "CHANGED" | "ONLY_IN_LEFT" | "ONLY_IN_RIGHT";
  leftValues: string[];
  rightValues: string[];
};

// Deliberately excludes personal names, party roles, ownership assertions and free-form OCR.
const comparableTypes = new Set([
  "ULPIN",
  "SURVEY_OR_GAT_NUMBER",
  "REGISTRATION_NUMBER",
  "DATE",
  "DOCUMENT_TYPE"
]);

function normalise(value: string): string {
  return value.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleUpperCase("en-IN");
}

function reviewedValues(facts: ReviewedDocumentFact[], fieldType: string): string[] {
  return [...new Set(facts
    .filter((fact) => fact.fieldType === fieldType
      && (fact.reviewStatus === "ACCEPTED" || fact.reviewStatus === "CORRECTED")
      && typeof fact.value === "string" && fact.value.trim().length > 0)
    .map((fact) => fact.value.trim()))].sort((a, b) => normalise(a).localeCompare(normalise(b)));
}

/** Compares only human-reviewed identifier/date/type facts; this is not title or ownership verification. */
export function compareReviewedDocumentFacts(
  left: ReviewedDocumentFact[],
  right: ReviewedDocumentFact[]
): DocumentFactComparison[] {
  const fieldTypes = [...new Set([...left, ...right]
    .map((fact) => fact.fieldType)
    .filter((fieldType) => comparableTypes.has(fieldType)))].sort();

  return fieldTypes.map((fieldType) => {
    const leftValues = reviewedValues(left, fieldType);
    const rightValues = reviewedValues(right, fieldType);
    const leftSet = new Set(leftValues.map(normalise));
    const rightSet = new Set(rightValues.map(normalise));
    const same = leftSet.size === rightSet.size && [...leftSet].every((value) => rightSet.has(value));
    const outcome: DocumentFactComparison["outcome"] = same ? "MATCH"
      : leftValues.length === 0 ? "ONLY_IN_RIGHT"
      : rightValues.length === 0 ? "ONLY_IN_LEFT"
      : "CHANGED";
    return { fieldType, outcome, leftValues, rightValues };
  }).filter((item) => item.leftValues.length > 0 || item.rightValues.length > 0);
}
