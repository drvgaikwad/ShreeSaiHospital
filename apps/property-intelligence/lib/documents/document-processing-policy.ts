import type { OcrPage } from "./document-intelligence";

export type PropertyDocumentType =
  | "MAHARASHTRA_7_12"
  | "MAHARASHTRA_8A"
  | "PROPERTY_CARD"
  | "INDEX_II"
  | "SALE_DEED"
  | "MUTATION_ENTRY"
  | "ENCUMBRANCE_OR_SEARCH"
  | "OTHER";

export type DocumentClassification = {
  documentType: PropertyDocumentType;
  confidence: "HIGH" | "MEDIUM" | "LOW";
  matchedTerms: string[];
  pageNumber: number | null;
  evidence: string;
};

const rules: Array<{ type: PropertyDocumentType; terms: RegExp[] }> = [
  { type: "MAHARASHTRA_7_12", terms: [/\b7\s*\/\s*12\b/i, /७\s*\/\s*१२/, /सातबारा/, /अधिकार अभिलेख/ ] },
  { type: "MAHARASHTRA_8A", terms: [/\b8\s*अ\b/i, /\b8A\b/i, /खाते उतारा/] },
  { type: "PROPERTY_CARD", terms: [/property\s*card/i, /मालमत्ता पत्रक/, /मिळकत पत्रिका/] },
  { type: "INDEX_II", terms: [/index\s*[- ]?ii/i, /सूची\s*क्रमांक\s*२/, /अनुक्रमांक\s*२/] },
  { type: "SALE_DEED", terms: [/sale\s*deed/i, /conveyance\s*deed/i, /खरेदीखत/, /विक्रीखत/] },
  { type: "MUTATION_ENTRY", terms: [/mutation\s*(?:entry|register)?/i, /फेरफार\s*(?:नोंद|पत्रक)?/, /नामांतरण/] },
  { type: "ENCUMBRANCE_OR_SEARCH", terms: [/encumbrance/i, /search\s*report/i, /बोजा\s*प्रमाणपत्र/] }
];

export function classifyPropertyDocument(pages: OcrPage[]): DocumentClassification {
  const scored = rules.map((rule) => {
    const matches: Array<{ term: string; pageNumber: number; line: string }> = [];
    for (const page of pages) {
      for (const line of page.text.split(/\r?\n/)) {
        for (const pattern of rule.terms) {
          const match = pattern.exec(line);
          if (match) matches.push({ term: match[0], pageNumber: page.pageNumber, line: line.trim() });
        }
      }
    }
    return { type: rule.type, matches };
  }).sort((a, b) => b.matches.length - a.matches.length);

  const winner = scored[0];
  if (!winner || winner.matches.length === 0) {
    return { documentType: "OTHER", confidence: "LOW", matchedTerms: [], pageNumber: null, evidence: "" };
  }
  const distinctTypesWithMatches = scored.filter((item) => item.matches.length > 0).length;
  const confidence = distinctTypesWithMatches > 1
    ? "LOW"
    : winner.matches.length >= 2 ? "HIGH" : "MEDIUM";
  return {
    documentType: winner.type,
    confidence,
    matchedTerms: [...new Set(winner.matches.map((item) => item.term))].slice(0, 8),
    pageNumber: winner.matches[0].pageNumber,
    evidence: winner.matches[0].line.slice(0, 180)
  };
}

export type OcrJobState = "QUEUED" | "PROCESSING" | "NEEDS_REVIEW" | "COMPLETED" | "FAILED" | "CANCELLED";
const transitions: Record<OcrJobState, OcrJobState[]> = {
  QUEUED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["NEEDS_REVIEW", "FAILED", "CANCELLED"],
  NEEDS_REVIEW: ["COMPLETED", "FAILED"],
  COMPLETED: [],
  FAILED: ["QUEUED"],
  CANCELLED: []
};

export function canTransitionOcrJob(from: OcrJobState, to: OcrJobState): boolean {
  return transitions[from].includes(to);
}

export type ExtractedFieldCandidate = {
  fieldType: string;
  value: string;
  pageNumber: number;
  evidence: string;
  confidence: number;
};

export function validateExtractedField(candidate: ExtractedFieldCandidate): boolean {
  if (!/^[A-Z][A-Z0-9_]{1,59}$/.test(candidate.fieldType)) return false;
  if (!candidate.value.trim() || candidate.value.length > 240) return false;
  if (!Number.isInteger(candidate.pageNumber) || candidate.pageNumber < 1) return false;
  if (!candidate.evidence.trim() || candidate.evidence.length > 500) return false;
  if (!Number.isFinite(candidate.confidence) || candidate.confidence < 0 || candidate.confidence > 1) return false;
  if (candidate.fieldType === "ULPIN" && !/^[A-Z0-9][A-Z0-9/-]{7,39}$/i.test(candidate.value)) return false;
  if (candidate.fieldType === "SURVEY_OR_GAT_NUMBER" && !/^[0-9०-९A-Zअ-ह][0-9०-९A-Zअ-ह/(). -]{0,39}$/i.test(candidate.value)) return false;
  if (candidate.fieldType === "DATE" && !isPlausibleDate(candidate.value)) return false;
  return true;
}

function isPlausibleDate(value: string): boolean {
  const ascii = value.replace(/[०-९]/g, (digit) => String("०१२३४५६७८९".indexOf(digit)));
  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(ascii);
  const ymd = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(ascii);
  if (!dmy && !ymd) return false;
  const day = Number(dmy ? dmy[1] : ymd?.[3]);
  const month = Number(dmy ? dmy[2] : ymd?.[2]);
  const year = Number(dmy ? dmy[3] : ymd?.[1]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2100) return false;
  return new Date(Date.UTC(year, month - 1, day)).getUTCDate() === day
    && new Date(Date.UTC(year, month - 1, day)).getUTCMonth() === month - 1;
}

export type FieldReviewAction = "ACCEPT" | "CORRECT" | "REJECT";
export function nextFieldReviewStatus(action: FieldReviewAction): "ACCEPTED" | "CORRECTED" | "REJECTED" {
  if (action === "ACCEPT") return "ACCEPTED";
  if (action === "CORRECT") return "CORRECTED";
  return "REJECTED";
}

export function isBoundedOcrPageSet(pages: OcrPage[]): boolean {
  if (pages.length < 1 || pages.length > 500) return false;
  const seen = new Set<number>();
  let totalCharacters = 0;
  for (const page of pages) {
    if (!Number.isInteger(page.pageNumber) || page.pageNumber < 1 || page.pageNumber > 500) return false;
    if (seen.has(page.pageNumber) || typeof page.text !== "string" || page.text.length > 200_000) return false;
    seen.add(page.pageNumber);
    totalCharacters += page.text.length;
    if (totalCharacters > 5_000_000) return false;
  }
  return true;
}
