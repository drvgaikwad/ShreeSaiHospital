import test from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { listOcrReviewQueue, reviewExtractedField } from "../lib/documents/ocr-review-service";

const reviewer = async (token: string | null) => token === "valid-reviewer-session" ? { reviewerId: "reviewer_01" } : null;
const decrypt = (value: { ciphertext: string }) => value.ciphertext.replace(/^enc:/, "");
const encrypt = (value: string) => ({ ciphertext: "enc:" + value, iv: "0123456789abcdef", tag: "0123456789abcdef" });

test("review queue refuses unauthorised sessions before reading data", async () => {
  let reads = 0;
  const db = { ocrProcessingJob: { findMany: async () => { reads += 1; return []; } } } as unknown as PrismaClient;
  const result = await listOcrReviewQueue(db, { reviewerSessionToken: null }, { authorizeReviewer: reviewer, decrypt });
  assert.equal(result.outcome, "REVIEWER_AUTH_REQUIRED");
  assert.equal(reads, 0);
});

test("review queue returns only pending fields after injected reviewer authorisation", async () => {
  const db = {
    ocrProcessingJob: {
      findMany: async () => [{
        id: "job_1", detectedDocumentType: "MAHARASHTRA_7_12", createdAt: new Date("2026-01-01"),
        fields: [{
          id: "field_1", fieldType: "ULPIN", valueCiphertext: "enc:MH12AB3456789012",
          valueIv: "0123456789abcdef", valueTag: "0123456789abcdef",
          evidenceCiphertext: "enc:ULPIN: MH12AB3456789012",
          evidenceIv: "0123456789abcdef", evidenceTag: "0123456789abcdef",
          pageNumber: 1, confidence: 0.9
        }]
      }]
    }
  } as unknown as PrismaClient;
  const result = await listOcrReviewQueue(db, { reviewerSessionToken: "valid-reviewer-session" }, { authorizeReviewer: reviewer, decrypt });
  assert.equal(result.outcome, "OK");
  if (result.outcome === "OK") {
    assert.equal(result.items[0].fields[0].value, "MH12AB3456789012");
    assert.equal(result.items[0].fields[0].evidence, "ULPIN: MH12AB3456789012");
  }
});

test("field correction is encrypted and final review decision completes the OCR job", async () => {
  const state: { fieldUpdate?: Record<string, unknown>; jobUpdate?: Record<string, unknown> } = {};
  const db = {
    documentExtractedField: {
      findUnique: async () => ({
        id: "field_1", fieldType: "ULPIN",
        valueCiphertext: "enc:MH12AB3456789012", valueIv: "0123456789abcdef", valueTag: "0123456789abcdef",
        evidenceCiphertext: "enc:ULPIN: MH12AB3456789012", evidenceIv: "0123456789abcdef", evidenceTag: "0123456789abcdef",
        pageNumber: 1, confidence: 0.9, reviewStatus: "PENDING",
        ocrJob: { id: "job_1", status: "NEEDS_REVIEW" }
      })
    },
    $transaction: async (callback: (tx: unknown) => Promise<unknown>) => callback({
      documentExtractedField: {
        updateMany: async (args: { data: Record<string, unknown> }) => {
          state.fieldUpdate = args.data;
          return { count: 1 };
        },
        count: async () => 0
      },
      ocrProcessingJob: {
        updateMany: async (args: { data: Record<string, unknown> }) => {
          state.jobUpdate = args.data;
          return { count: 1 };
        }
      }
    })
  } as unknown as PrismaClient;

  const result = await reviewExtractedField(db, {
    reviewerSessionToken: "valid-reviewer-session",
    fieldId: "field_1",
    action: "CORRECT",
    correctedValue: "MH12AB3456789012"
  }, { authorizeReviewer: reviewer, decrypt, encrypt });
  assert.deepEqual(result, { outcome: "UPDATED", status: "CORRECTED", jobCompleted: true });
  assert.equal(state.fieldUpdate?.reviewStatus, "CORRECTED");
  assert.equal(state.fieldUpdate?.reviewedBy, "reviewer_01");
  assert.equal(state.fieldUpdate?.correctedValueCiphertext, "enc:MH12AB3456789012");
  assert.equal(state.jobUpdate?.status, "COMPLETED");
});
