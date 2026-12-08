export type OcrPage = { pageNumber: number; text: string };
export type EvidenceField = {
  value: string;
  pageNumber: number;
  evidence: string;
  confidence: "HIGH" | "MEDIUM";
};
export type DocumentIntelligenceResult = {
  languageHints: Array<"EN" | "DEVANAGARI" | "MIXED" | "UNKNOWN">;
  identifiers: {
    ulpin: EvidenceField[];
    surveyOrGatNumber: EvidenceField[];
    registrationNumber: EvidenceField[];
  };
  dates: EvidenceField[];
  warnings: string[];
};

const compact = (value: string) => value.replace(/\s+/g, " ").trim();
const unique = <T extends { value: string; pageNumber: number }>(items: T[]) => {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = item.value.toLocaleLowerCase("en-IN") + ":" + item.pageNumber;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

function evidence(pageNumber: number, text: string, value: string, confidence: "HIGH" | "MEDIUM"): EvidenceField {
  const clean = compact(text);
  const at = clean.toLocaleLowerCase("en-IN").indexOf(value.toLocaleLowerCase("en-IN"));
  const start = Math.max(0, at < 0 ? 0 : at - 65);
  return { value, pageNumber, evidence: clean.slice(start, Math.min(clean.length, start + 180)), confidence };
}

function extractAfterLabel(
  pages: OcrPage[],
  label: RegExp,
  value: RegExp,
  confidence: "HIGH" | "MEDIUM" = "HIGH"
): EvidenceField[] {
  const found: EvidenceField[] = [];
  for (const page of pages) {
    const lines = page.text.split(/\r?\n/);
    for (const line of lines) {
      const labelMatch = label.exec(line);
      if (!labelMatch) continue;
      const tail = line.slice(labelMatch.index + labelMatch[0].length);
      const match = value.exec(tail) ?? value.exec(line);
      if (match?.[0]) found.push(evidence(page.pageNumber, line, compact(match[0]), confidence));
    }
  }
  return unique(found);
}

/**
 * Deterministic post-OCR extraction only. This does not perform OCR, identify a person,
 * establish ownership/title, or validate a government record.
 */
export function analyseOcrPages(pages: OcrPage[]): DocumentIntelligenceResult {
  const safePages = pages.filter((page) => Number.isInteger(page.pageNumber) && page.pageNumber > 0 && typeof page.text === "string");
  const allText = safePages.map((page) => page.text).join("\n");
  const hasMr = /[\u0900-\u097F]/.test(allText);
  const hasLatin = /[A-Za-z]/.test(allText);
  const hasDevanagari = /[\u0900-\u097F]/.test(allText);
  const languageHints: DocumentIntelligenceResult["languageHints"] = [];
  if (hasMr && hasLatin) languageHints.push("MIXED");
  else if (hasDevanagari) languageHints.push("DEVANAGARI");
  else if (hasLatin) languageHints.push("EN");
  else languageHints.push("UNKNOWN");

  const ulpin = extractAfterLabel(
    safePages,
    /(?:ULPIN|Bhu[- ]?Aadhaar|भू[- ]?आधार|यूएलपिन)\s*[:#：-]?/i,
    /[A-Z0-9][A-Z0-9/-]{7,23}/i
  );
  const surveyOrGatNumber = extractAfterLabel(
    safePages,
    /(?:Survey\s*(?:No\.?|Number)?|Gat\s*(?:No\.?|Number)?|Plot\s*(?:No\.?|Number)?|सर्वे\s*(?:नं\.?|क्रमांक)?|गट\s*(?:नं\.?|क्रमांक)?|प्लॉट\s*(?:नं\.?|क्रमांक)?)\s*[:#：-]?/i,
    /[0-9०-९A-Zअ-ह/-]{1,30}/i,
    "MEDIUM"
  );
  const registrationNumber = extractAfterLabel(
    safePages,
    /(?:Document\s*(?:No\.?|Number)|Registration\s*(?:No\.?|Number)|दस्त\s*(?:क्रमांक|नं\.?))\s*[:#：-]?/i,
    /[A-Z0-9/-]{3,40}/i
  );

  const dates: EvidenceField[] = [];
  for (const page of safePages) {
    const pattern = /(?<![0-9०-९])(?:[0-3०-३]?[0-9०-९][/-][01०१]?[0-9०-९][/-][0-9०-९]{4}|[0-9०-९]{4}[/-][01०१]?[0-9०-९][/-][0-3०-३]?[0-9०-९])(?![0-9०-९])/g;
    for (const match of page.text.matchAll(pattern)) {
      dates.push(evidence(page.pageNumber, match[0], match[0], "MEDIUM"));
    }
  }

  const warnings = [
    "Extracted values are OCR-derived candidates and require human verification against the source document.",
    "A document, identifier, name match or extracted date does not establish identity, current ownership, title, possession or legal validity."
  ];
  if (safePages.length === 0) warnings.push("No valid OCR pages were supplied.");
  return {
    languageHints,
    identifiers: {
      ulpin,
      surveyOrGatNumber,
      registrationNumber
    },
    dates: unique(dates),
    warnings
  };
}
