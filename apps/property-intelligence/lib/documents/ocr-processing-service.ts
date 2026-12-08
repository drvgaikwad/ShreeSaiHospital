import { Prisma, type PrismaClient } from "@prisma/client";
import { authenticateCustomerSession } from "@/lib/auth/customer-session";
import { analyseOcrPages, type OcrPage } from "./document-intelligence";
import {
  classifyPropertyDocument,
  validateExtractedField,
  type ExtractedFieldCandidate,
  isBoundedOcrPageSet
} from "./document-processing-policy";

type Ciphertext = { ciphertext: string; iv: string; tag: string };
type EncryptValue = (plaintext: string) => Ciphertext;

export type CreateOcrJobResult =
  | { outcome: "QUEUED"; jobId: string; reused: boolean }
  | { outcome: "AUTHENTICATION_REQUIRED" | "ARTIFACT_NOT_AVAILABLE" | "INVALID_REQUEST" | "CONFLICT" };

export async function createOcrProcessingJob(
  db: PrismaClient,
  input: { sessionToken: string | null; artifactId: string; idempotencyKey: string },
  now = new Date()
): Promise<CreateOcrJobResult> {
  if (!input.artifactId || input.artifactId.length > 128
      || !/^[A-Za-z0-9_-]{16,128}$/.test(input.idempotencyKey ?? "")) {
    return { outcome: "INVALID_REQUEST" };
  }
  const session = await authenticateCustomerSession(db, input.sessionToken, now);
  if (!session) return { outcome: "AUTHENTICATION_REQUIRED" };

  const artifact = await db.documentArtifact.findFirst({
    where: {
      id: input.artifactId,
      accountId: session.accountId,
      status: { in: ["SCANNED", "AVAILABLE"] },
      malwareScanResult: "CLEAN"
    },
    select: { id: true, accountId: true }
  });
  if (!artifact) return { outcome: "ARTIFACT_NOT_AVAILABLE" };

  const existing = await db.ocrProcessingJob.findUnique({
    where: { accountId_idempotencyKey: { accountId: session.accountId, idempotencyKey: input.idempotencyKey } },
    select: { id: true, artifactId: true, status: true }
  });
  if (existing) {
    return existing.artifactId === artifact.id
      ? { outcome: "QUEUED", jobId: existing.id, reused: true }
      : { outcome: "CONFLICT" };
  }

  try {
    const job = await db.ocrProcessingJob.create({
      data: { artifactId: artifact.id, accountId: session.accountId, idempotencyKey: input.idempotencyKey },
      select: { id: true }
    });
    return { outcome: "QUEUED", jobId: job.id, reused: false };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const raced = await db.ocrProcessingJob.findUnique({
        where: { accountId_idempotencyKey: { accountId: session.accountId, idempotencyKey: input.idempotencyKey } },
        select: { id: true, artifactId: true }
      });
      if (raced?.artifactId === artifact.id) return { outcome: "QUEUED", jobId: raced.id, reused: true };
      return { outcome: "CONFLICT" };
    }
    return { outcome: "CONFLICT" };
  }
}

/** Worker claim is compare-and-set; two workers cannot both claim the same queued job. */
export async function claimNextOcrJob(db: PrismaClient, now = new Date()): Promise<string | null> {
  const candidate = await db.ocrProcessingJob.findFirst({
    where: { status: "QUEUED" },
    orderBy: { createdAt: "asc" },
    select: { id: true }
  });
  if (!candidate) return null;
  const claimed = await db.ocrProcessingJob.updateMany({
    where: { id: candidate.id, status: "QUEUED" },
    data: { status: "PROCESSING", startedAt: now, attemptCount: { increment: 1 }, errorCode: null }
  });
  return claimed.count === 1 ? candidate.id : null;
}

export async function completeOcrProcessingJob(
  db: PrismaClient,
  input: {
    jobId: string;
    pages: OcrPage[];
    engine: string;
    engineVersion: string;
    encrypt: EncryptValue;
  },
  now = new Date()
): Promise<{ outcome: "NEEDS_REVIEW"; fieldCount: number } | { outcome: "JOB_NOT_PROCESSING" | "NO_VALID_PAGES" | "INPUT_LIMIT_EXCEEDED" }> {
  if (!input.jobId || !/^[A-Za-z0-9._-]{1,80}$/.test(input.engine)
      || !/^[A-Za-z0-9._-]{1,80}$/.test(input.engineVersion)) return { outcome: "JOB_NOT_PROCESSING" };
  const pages = input.pages.filter((page) => Number.isInteger(page.pageNumber) && page.pageNumber > 0 && typeof page.text === "string");
  if (pages.length === 0) return { outcome: "NO_VALID_PAGES" };
  if (!isBoundedOcrPageSet(pages)) return { outcome: "INPUT_LIMIT_EXCEEDED" };
  const job = await db.ocrProcessingJob.findUnique({
    where: { id: input.jobId },
    select: { id: true, status: true, artifact: { select: { status: true, malwareScanResult: true } } }
  });
  if (!job || job.status !== "PROCESSING" || !["SCANNED", "AVAILABLE"].includes(job.artifact.status)
      || job.artifact.malwareScanResult !== "CLEAN") return { outcome: "JOB_NOT_PROCESSING" };

  const parsed = analyseOcrPages(pages);
  const classification = classifyPropertyDocument(pages);
  const candidates: ExtractedFieldCandidate[] = [];
  const add = (fieldType: string, items: Array<{ value: string; pageNumber: number; evidence: string; confidence: "HIGH" | "MEDIUM" }>) => {
    for (const item of items) candidates.push({
      fieldType, value: item.value, pageNumber: item.pageNumber, evidence: item.evidence,
      confidence: item.confidence === "HIGH" ? 0.9 : 0.65
    });
  };
  add("ULPIN", parsed.identifiers.ulpin);
  add("SURVEY_OR_GAT_NUMBER", parsed.identifiers.surveyOrGatNumber);
  add("REGISTRATION_NUMBER", parsed.identifiers.registrationNumber);
  add("DATE", parsed.dates);
  if (classification.documentType !== "OTHER") {
    candidates.push({
      fieldType: "DOCUMENT_TYPE",
      value: classification.documentType,
      pageNumber: classification.pageNumber ?? 1,
      evidence: classification.evidence || classification.matchedTerms.join(", "),
      confidence: classification.confidence === "HIGH" ? 0.95 : classification.confidence === "MEDIUM" ? 0.75 : 0.4
    });
  }
  const valid = candidates.filter(validateExtractedField);
  const encryptedFields = valid.map((field) => {
    const value = input.encrypt(field.value);
    const evidence = input.encrypt(field.evidence);
    for (const encrypted of [value, evidence]) {
      if (!encrypted.ciphertext || encrypted.ciphertext.length > 100_000
          || !encrypted.iv || encrypted.iv.length > 32 || !encrypted.tag || encrypted.tag.length > 32) {
        throw new Error("INVALID_ENCRYPTION_ADAPTER_OUTPUT");
      }
    }
    return {
      fieldType: field.fieldType,
      valueCiphertext: value.ciphertext, valueIv: value.iv, valueTag: value.tag,
      pageNumber: field.pageNumber,
      evidenceCiphertext: evidence.ciphertext, evidenceIv: evidence.iv, evidenceTag: evidence.tag,
      confidence: field.confidence
    };
  });

  await db.$transaction(async (tx) => {
    const changed = await tx.ocrProcessingJob.updateMany({
      where: { id: input.jobId, status: "PROCESSING" },
      data: {
        status: "NEEDS_REVIEW",
        engine: input.engine,
        engineVersion: input.engineVersion,
        detectedDocumentType: classification.documentType,
        languageHints: parsed.languageHints,
        pageCount: pages.length,
        completedAt: now
      }
    });
    if (changed.count !== 1) throw new Error("OCR_JOB_STATE_CHANGED");
    if (encryptedFields.length) {
      await tx.documentExtractedField.createMany({
        data: encryptedFields.map((field) => ({ ...field, ocrJobId: input.jobId }))
      });
    }
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  return { outcome: "NEEDS_REVIEW", fieldCount: encryptedFields.length };
}


export async function failOcrProcessingJob(
  db: PrismaClient,
  input: { jobId: string; errorCode: string },
  now = new Date()
): Promise<boolean> {
  if (!input.jobId || !/^[A-Z0-9_]{2,80}$/.test(input.errorCode)) return false;
  const updated = await db.ocrProcessingJob.updateMany({
    where: { id: input.jobId, status: "PROCESSING" },
    data: { status: "FAILED", errorCode: input.errorCode, completedAt: now }
  });
  return updated.count === 1;
}
