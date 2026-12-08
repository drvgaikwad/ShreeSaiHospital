import test from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { claimNextOcrJob, completeOcrProcessingJob } from "../lib/documents/ocr-processing-service";

test("worker claim uses compare-and-set and does not double-claim", async () => {
  let updates = 0;
  const db = {
    ocrProcessingJob: {
      findFirst: async () => ({ id: "job_1" }),
      updateMany: async () => { updates += 1; return { count: 0 }; }
    }
  } as unknown as PrismaClient;
  assert.equal(await claimNextOcrJob(db), null);
  assert.equal(updates, 1);
});

test("worker completion persists encrypted candidates and parks job for review", async () => {
  const created: Array<Record<string, unknown>> = [];
  const state: { jobUpdate?: Record<string, unknown> } = {};
  const db = {
    ocrProcessingJob: {
      findUnique: async () => ({
        id: "job_1",
        status: "PROCESSING",
        artifact: { status: "SCANNED", malwareScanResult: "CLEAN" }
      })
    },
    $transaction: async (callback: (tx: unknown) => Promise<unknown>) => callback({
      ocrProcessingJob: {
        updateMany: async (args: { data: Record<string, unknown> }) => {
          state.jobUpdate = args.data;
          return { count: 1 };
        }
      },
      documentExtractedField: {
        createMany: async (args: { data: Array<Record<string, unknown>> }) => {
          created.push(...args.data);
          return { count: args.data.length };
        }
      }
    })
  } as unknown as PrismaClient;

  const result = await completeOcrProcessingJob(db, {
    jobId: "job_1",
    engine: "test-engine",
    engineVersion: "1.0",
    pages: [{ pageNumber: 1, text: "7/12\nअधिकार अभिलेख\nULPIN: MH12AB3456789012\nSurvey No: 123/4" }],
    encrypt: (value) => ({ ciphertext: "enc:" + value, iv: "0123456789abcdef", tag: "0123456789abcdef" })
  });
  assert.equal(result.outcome, "NEEDS_REVIEW");
  if (result.outcome === "NEEDS_REVIEW") assert.ok(result.fieldCount >= 2);
  assert.equal(state.jobUpdate?.status, "NEEDS_REVIEW");
  assert.ok(created.length >= 2);
  assert.ok(created.every((field) => String(field.valueCiphertext).startsWith("enc:")));
  assert.ok(created.every((field) => field.reviewStatus === undefined));
});
