import { createHmac } from "node:crypto";

const DEVANAGARI_DIGITS: Record<string, string> = {
  "०": "0", "१": "1", "२": "2", "३": "3", "४": "4",
  "५": "5", "६": "6", "७": "7", "८": "8", "९": "9"
};

/**
 * Conservative script-preserving normalisation for candidate matching.
 * This does not transliterate, merge identities, or establish that two names
 * refer to the same person. Keep the original encrypted source spelling too.
 */
export function normalizeNameForMatching(input: string): string {
  return input
    .normalize("NFKC")
    .replace(/[०-९]/g, (digit) => DEVANAGARI_DIGITS[digit] ?? digit)
    .toLocaleLowerCase("en-IN")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/** A keyed token supports exact candidate lookup without indexing plaintext names. */
export function createNameMatchToken(input: string): string {
  const secret = process.env.SEARCH_TOKEN_KEY;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error("SEARCH_TOKEN_KEY must contain at least 32 bytes");
  }
  const normalized = normalizeNameForMatching(input);
  if (!normalized) throw new Error("A non-empty name is required");
  return createHmac("sha256", secret).update(normalized, "utf8").digest("hex");
}
