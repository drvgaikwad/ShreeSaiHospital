import { createHmac } from "node:crypto";

const DEVANAGARI_DIGITS: Record<string, string> = {
  "०":"0","१":"1","२":"2","३":"3","४":"4",
  "५":"5","६":"6","७":"7","८":"8","९":"9"
};

/** Exact candidate normalisation. Script is preserved; no transliteration or identity merging. */
export function normalizeNameForMatching(input: string): string {
  return input.normalize("NFKC")
    .replace(/[०-९]/g, d => DEVANAGARI_DIGITS[d] ?? d)
    .toLocaleLowerCase("en-IN")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[\u00A0\u202F]/g, " ")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim().replace(/\s+/g, " ");
}
export type NameScript = "Devanagari" | "Latin" | "Other";
export function detectNameScript(input: string): NameScript {
  if (/\p{Script=Devanagari}/u.test(input)) return "Devanagari";
  if (/\p{Script=Latin}/u.test(input)) return "Latin";
  return "Other";
}
export const normalizeGeographyName = normalizeNameForMatching;

/** Keyed token permits exact lookup without storing plaintext names in indexes. */
export function createNameMatchToken(input: string): string {
  const secret = process.env.SEARCH_TOKEN_KEY;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) throw new Error("SEARCH_TOKEN_KEY must contain at least 32 bytes");
  const normalized = normalizeNameForMatching(input);
  if (!normalized) throw new Error("A non-empty name is required");
  return createHmac("sha256", secret).update(normalized, "utf8").digest("hex");
}
