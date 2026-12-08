import { Prisma, type PrismaClient } from "@prisma/client";
import {
  validateExtractedField,
  nextFieldReviewStatus,
  type FieldReviewAction
} from "./document-processing-policy";

type Ciphertext = { ciphertext: string; iv: string; tag: string };
type DecryptValue = (value: Ciphertext) => string;
type EncryptValue = (plaintext: string) => Ciphertext;
type Reviewer = { reviewerId: string };
type AuthorizeReviewer = (sessionToken: string | null) => Promise<Reviewer | null>;

export type OcrReviewQueueResult =
  | { outcome: "OK"; items: Array<{ jobId: string; documentType: string | null; createdAt: Date; fields: Array<{ fieldId: string; fieldType: string; value: string; evidence: string; pageNumber: number; confidence: number }> }> }
  | { outcome: "REVIEWER_AUTH_REQUIRED" | "REVIEW_DATA_UNAVAILABLE" };

function validReviewer(reviewer: Reviewer | null): reviewer is Reviewer {
  return !!reviewer && /^[A-Za-z0-9._:@-]{1,160}$/.test(reviewer.reviewerId);
}

function validCiphertext(value: Ciphertext): boolean {
  return !!value && typeof value.ciphertext === "string" && value.ciphertext.length > 0
    && value.ciphertext.length <= 100_000 && /^[A-Za-z0-9+/=_-]{8,32}$/.test(value.iv)
    && /^[A-Za-z0-9+/=_-]{8,32}$/.test(value.tag);
}

/** Reviewer authorisation and KMS decryption are injected by the trusted server layer. */
export async function listOcrReviewQueue(
  db: PrismaClient,
  input: { reviewerSessionToken: string | null; limit?: number },
  deps: { authorizeReviewer: AuthorizeReviewer; decrypt: DecryptValue }
): Promise<OcrReviewQueueResult> {
  let reviewer: Reviewer | null = null;
  try { reviewer = await deps.authorizeReviewer(input.reviewerSessionToken); } catch {
    return { outcome: "REVIEWER_AUTH_REQUIRED" };
  }
  if (!validReviewer(reviewer)) return { outcome: "REVIEWER_AUTH_REQUIRED" };
  const limit = input.limit ?? 20;
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) return { outcome: "REVIEW_DATA_UNAVAILABLE" };

  const jobs = await db.ocrProcessingJob.findMany({
    where: { status: "NEEDS_REVIEW", fields: { some: { reviewStatus: "PENDING" } } },
    orderBy: { createdAt: "asc" },
    take: limit,
    select: {
      id: true, detectedDocumentType: true, createdAt: true,
      fields: {
        where: { reviewStatus: "PENDING" },
        orderBy: { pageNumber: "asc" },
        select: {
          id: true, fieldType: true, valueCiphertext: true, valueIv: true, valueTag: true,
          evidenceCiphertext: true, evidenceIv: true, evidenceTag: true, pageNumber: true, confidence: true
        }
      }
    }
  });

  try {
    return {
      outcome: "OK",
      items: jobs.map((job) => ({
        jobId: job.id,
        documentType: job.detectedDocumentType,
        createdAt: job.createdAt,
        fields: job.fields.map((field) => {
          const valueCiphertext = { ciphertext: field.valueCiphertext, iv: field.valueIv, tag: field.valueTag };
          const evidenceCiphertext = { ciphertext: field.evidenceCiphertext, iv: field.evidenceIv, tag: field.evidenceTag };
          if (!validCiphertext(valueCiphertext) || !validCiphertext(evidenceCiphertext)) {
            throw new Error("INVALID_ENCRYPTED_REVIEW_FIELD");
          }
          return {
            fieldId: field.id,
            fieldType: field.fieldType,
            value: deps.decrypt(valueCiphertext),
            evidence: deps.decrypt(evidenceCiphertext),
            pageNumber: field.pageNumber,
            confidence: field.confidence
          };
        })
      }))
    };
  } catch {
    return { outcome: "REVIEW_DATA_UNAVAILABLE" };
  }
}

export type ReviewFieldResult =
  | { outcome: "UPDATED"; status: "ACCEPTED" | "CORRECTED" | "REJECTED"; jobCompleted: boolean }
  | { outcome: "REVIEWER_AUTH_REQUIRED" | "FIELD_NOT_REVIEWABLE" | "INVALID_CORRECTION" | "CONFLICT" };

/** Field review is atomic; a job completes only after every candidate has a human decision. */
export async function reviewExtractedField(
  db: PrismaClient,
  input: {
    reviewerSessionToken: string | null;
    fieldId: string;
    action: FieldReviewAction;
    correctedValue?: string;
  },
  deps: { authorizeReviewer: AuthorizeReviewer; decrypt: DecryptValue; encrypt: EncryptValue },
  now = new Date()
): Promise<ReviewFieldResult> {
  let reviewer: Reviewer | null = null;
  try { reviewer = await deps.authorizeReviewer(input.reviewerSessionToken); } catch {
    return { outcome: "REVIEWER_AUTH_REQUIRED" };
  }
  if (!validReviewer(reviewer)) return { outcome: "REVIEWER_AUTH_REQUIRED" };
  if (!input.fieldId || input.fieldId.length > 128
      || !["ACCEPT", "CORRECT", "REJECT"].includes(input.action)) return { outcome: "FIELD_NOT_REVIEWABLE" };

  const field = await db.documentExtractedField.findUnique({
    where: { id: input.fieldId },
    select: {
      id: true, fieldType: true, valueCiphertext: true, valueIv: true, valueTag: true,
      evidenceCiphertext: true, evidenceIv: true, evidenceTag: true,
      pageNumber: true, confidence: true, reviewStatus: true,
      ocrJob: { select: { id: true, status: true } }
    }
  });
  if (!field || field.reviewStatus !== "PENDING" || field.ocrJob.status !== "NEEDS_REVIEW") {
    return { outcome: "FIELD_NOT_REVIEWABLE" };
  }

  let correction: Ciphertext | null = null;
  if (input.action !== "REJECT") {
    try {
      const evidenceCiphertext = { ciphertext: field.evidenceCiphertext, iv: field.evidenceIv, tag: field.evidenceTag };
      if (!validCiphertext(evidenceCiphertext)) return { outcome: "CONFLICT" };
      const evidence = deps.decrypt(evidenceCiphertext);
      let value: string;
      if (input.action === "CORRECT") {
        if (typeof input.correctedValue !== "string" || !input.correctedValue.trim()
            || input.correctedValue.length > 240) return { outcome: "INVALID_CORRECTION" };
        value = input.correctedValue.trim();
        correction = deps.encrypt(value);
        if (!validCiphertext(correction)) return { outcome: "CONFLICT" };
      } else {
        const original = { ciphertext: field.valueCiphertext, iv: field.valueIv, tag: field.valueTag };
        if (!validCiphertext(original)) return { outcome: "CONFLICT" };
        value = deps.decrypt(original);
      }
      if (!validateExtractedField({
        fieldType: field.fieldType, value, evidence,
        pageNumber: field.pageNumber, confidence: field.confidence
      })) return { outcome: "INVALID_CORRECTION" };
    } catch {
      return { outcome: "CONFLICT" };
    }
  }

  const status = nextFieldReviewStatus(input.action);
  try {
    return await db.$transaction(async (tx) => {
      const changed = await tx.documentExtractedField.updateMany({
        where: { id: field.id, reviewStatus: "PENDING", ocrJob: { status: "NEEDS_REVIEW" } },
        data: {
          reviewStatus: status,
          reviewedBy: reviewer.reviewerId,
          reviewedAt: now,
          correctedValueCiphertext: correction?.ciphertext ?? null,
          correctedValueIv: correction?.iv ?? null,
          correctedValueTag: correction?.tag ?? null
        }
      });
      if (changed.count !== 1) return { outcome: "CONFLICT" as const };
      const remaining = await tx.documentExtractedField.count({
        where: { ocrJobId: field.ocrJob.id, reviewStatus: "PENDING" }
      });
      let jobCompleted = false;
      if (remaining === 0) {
        const completed = await tx.ocrProcessingJob.updateMany({
          where: { id: field.ocrJob.id, status: "NEEDS_REVIEW" },
          data: { status: "COMPLETED", completedAt: now }
        });
        jobCompleted = completed.count === 1;
        if (!jobCompleted) throw new Error("OCR_JOB_COMPLETION_CONFLICT");
      }
      return { outcome: "UPDATED" as const, status, jobCompleted };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch {
    return { outcome: "CONFLICT" };
  }
}
