import test from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { reviewExtractedField } from "../lib/documents/ocr-field-review-service";

function makeDb(options: { updateCount?: number; pendingAfter?: number } = {}) {
  const state: { fieldUpdate?: Record<string, unknown>; event?: Record<string, unknown>; jobUpdate?: Record<string, unknown> } = {};
  const db = {
    documentExtractedField: {
      findFirst: async () => ({ id: "field_1", fieldType: "SURVEY_OR_GAT_NUMBER", pageNumber: 1, reviewStatus: "PENDING" })
    },
    $transaction: async (callback: (tx: unknown) => Promise<unknown>) => callback({
      documentExtractedField: {
        updateMany: async (args: { data: Record<string, unknown> }) => {
          state.fieldUpdate = args.data;
          return { count: options.updateCount ?? 1 };
        },
        count: async () => options.pendingAfter ?? 0
      },
      documentExtractedFieldReviewEvent: {
        create: async (args: { data: Record<string, unknown> }) => { state.event = args.data; return args.data; }
      },
      ocrProcessingJob: {
        updateMany: async (args: { data: Record<string, unknown> }) => {
          state.jobUpdate = args.data;
          return { count: 1 };
        }
      }
    })
  } as unknown as PrismaClient;
  return { db, state };
}

const dependencies = {
  authorizeReviewer: async () => "reviewer:staff-01",
  encrypt: (value: string) => ({ ciphertext: "cipher:" + value, iv: "0123456789abcdef", tag: "0123456789abcdef" })
};

test("acceptance records reviewer audit and completes job after final pending field", async () => {
  const { db, state } = makeDb({ pendingAfter: 0 });
  const result = await reviewExtractedField(db, {
    sessionToken: "opaque-session", ocrJobId: "job_1", fieldId: "field_1", action: "ACCEPT"
  }, dependencies);
  assert.deepEqual(result, { outcome: "REVIEWED", status: "ACCEPTED", jobCompleted: true });
  assert.equal(state.fieldUpdate?.reviewedBy, "reviewer:staff-01");
  assert.equal(state.event?.action, "ACCEPT");
  assert.equal(state.jobUpdate?.status, "COMPLETED");
});

test("correction is encrypted and original OCR value is never replaced", async () => {
  const { db, state } = makeDb({ pendingAfter: 2 });
  const result = await reviewExtractedField(db, {
    sessionToken: "opaque-session", ocrJobId: "job_1", fieldId: "field_1",
    action: "CORRECT", correctedValue: "१२३/४"
  }, dependencies);
  assert.equal(result.outcome, "REVIEWED");
  assert.equal(state.fieldUpdate?.reviewStatus, "CORRECTED");
  assert.equal(state.fieldUpdate?.correctedValueCiphertext, "cipher:१२३/४");
  assert.equal(state.fieldUpdate?.valueCiphertext, undefined);
  assert.equal(state.jobUpdate, undefined);
});

test("review requires server-authorised reviewer identity", async () => {
  const { db } = makeDb();
  const result = await reviewExtractedField(db, {
    sessionToken: null, ocrJobId: "job_1", fieldId: "field_1", action: "REJECT"
  }, { ...dependencies, authorizeReviewer: async () => null });
  assert.equal(result.outcome, "AUTHENTICATION_REQUIRED");
});

test("invalid correction and compare-and-set race are rejected", async () => {
  const { db } = makeDb();
  const invalid = await reviewExtractedField(db, {
    sessionToken: "session", ocrJobId: "job_1", fieldId: "field_1",
    action: "CORRECT", correctedValue: "x".repeat(241)
  }, dependencies);
  assert.equal(invalid.outcome, "INVALID_REQUEST");

  const raced = makeDb({ updateCount: 0 });
  const conflict = await reviewExtractedField(raced.db, {
    sessionToken: "session", ocrJobId: "job_1", fieldId: "field_1", action: "REJECT"
  }, dependencies);
  assert.equal(conflict.outcome, "CONFLICT");
});
