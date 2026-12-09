import { Prisma, type PrismaClient } from "@prisma/client";
import { nextFieldReviewStatus, validateExtractedField } from "./document-processing-policy";

type Ciphertext = { ciphertext: string; iv: string; tag: string };
type EncryptValue = (plaintext: string) => Ciphertext;
type ReviewerAuthorizer = (sessionToken: string | null) => Promise<string | null>;

export type ReviewExtractedFieldInput = {
  sessionToken: string | null;
  ocrJobId: string;
  fieldId: string;
  action: "ACCEPT" | "CORRECT" | "REJECT";
  correctedValue?: string;
  note?: string;
};

export type ReviewExtractedFieldResult =
  | { outcome: "REVIEWED"; status: "ACCEPTED" | "CORRECTED" | "REJECTED"; jobCompleted: boolean }
  | { outcome: "AUTHENTICATION_REQUIRED" | "INVALID_REQUEST" | "FIELD_NOT_REVIEWABLE" | "CONFLICT" };

/**
 * Reviewer identity must come from a server-side administrative authorizer.
 * Never pass a reviewer ID or role supplied by the browser.
 */
export async function reviewExtractedField(
  db: PrismaClient,
  input: ReviewExtractedFieldInput,
  dependencies: { authorizeReviewer: ReviewerAuthorizer; encrypt: EncryptValue },
  now = new Date()
): Promise<ReviewExtractedFieldResult> {
  if (!input.ocrJobId || input.ocrJobId.length > 128 || !input.fieldId || input.fieldId.length > 128
      || !["ACCEPT", "CORRECT", "REJECT"].includes(input.action)
      || (input.note !== undefined && (input.note.length > 500 || /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(input.note)))) {
    return { outcome: "INVALID_REQUEST" };
  }
  if (input.action === "CORRECT" && (!input.correctedValue || input.correctedValue.trim().length === 0 || input.correctedValue.length > 240)) {
    return { outcome: "INVALID_REQUEST" };
  }
  if (input.action !== "CORRECT" && input.correctedValue !== undefined) return { outcome: "INVALID_REQUEST" };

  const reviewerId = await dependencies.authorizeReviewer(input.sessionToken);
  if (!reviewerId || reviewerId.length > 160) return { outcome: "AUTHENTICATION_REQUIRED" };

  const field = await db.documentExtractedField.findFirst({
    where: { id: input.fieldId, ocrJobId: input.ocrJobId, ocrJob: { status: "NEEDS_REVIEW" } },
    select: { id: true, fieldType: true, pageNumber: true, reviewStatus: true }
  });
  if (!field || field.reviewStatus !== "PENDING") return { outcome: "FIELD_NOT_REVIEWABLE" };

  let corrected: Ciphertext | undefined;
  if (input.action === "CORRECT") {
    const candidate = {
      fieldType: field.fieldType,
      value: input.correctedValue!,
      pageNumber: field.pageNumber,
      evidence: "Reviewer correction",
      confidence: 1
    };
    if (!validateExtractedField(candidate)) return { outcome: "INVALID_REQUEST" };
    corrected = dependencies.encrypt(input.correctedValue!);
    if (!corrected.ciphertext || corrected.ciphertext.length > 100_000
        || !corrected.iv || corrected.iv.length > 32 || !corrected.tag || corrected.tag.length > 32) {
      return { outcome: "INVALID_REQUEST" };
    }
  }

  const nextStatus = nextFieldReviewStatus(input.action);
  try {
    return await db.$transaction(async (tx) => {
      const changed = await tx.documentExtractedField.updateMany({
        where: { id: field.id, ocrJobId: input.ocrJobId, reviewStatus: "PENDING" },
        data: {
          reviewStatus: nextStatus,
          reviewedBy: reviewerId,
          reviewedAt: now,
          reviewNote: input.note ?? null,
          ...(corrected ? {
            correctedValueCiphertext: corrected.ciphertext,
            correctedValueIv: corrected.iv,
            correctedValueTag: corrected.tag
          } : {})
        }
      });
      if (changed.count !== 1) throw new Error("FIELD_REVIEW_RACE");

      await tx.documentExtractedFieldReviewEvent.create({
        data: {
          ocrJobId: input.ocrJobId,
          fieldId: field.id,
          reviewerId,
          action: input.action,
          previousStatus: "PENDING",
          nextStatus,
          note: input.note ?? null
        }
      });

      const remaining = await tx.documentExtractedField.count({
        where: { ocrJobId: input.ocrJobId, reviewStatus: "PENDING" }
      });
      const jobCompleted = remaining === 0;
      if (jobCompleted) {
        await tx.ocrProcessingJob.updateMany({
          where: { id: input.ocrJobId, status: "NEEDS_REVIEW" },
          data: { status: "COMPLETED" }
        });
      }
      return { outcome: "REVIEWED", status: nextStatus, jobCompleted };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch {
    return { outcome: "CONFLICT" };
  }
}
