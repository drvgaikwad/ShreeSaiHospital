CREATE TYPE "OcrProcessingStatus" AS ENUM ('QUEUED', 'PROCESSING', 'NEEDS_REVIEW', 'COMPLETED', 'FAILED', 'CANCELLED');
CREATE TYPE "ExtractedFieldReviewStatus" AS ENUM ('PENDING', 'ACCEPTED', 'CORRECTED', 'REJECTED');

CREATE TABLE "OcrProcessingJob" (
  "id" TEXT NOT NULL,
  "artifactId" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "idempotencyKey" VARCHAR(128) NOT NULL,
  "status" "OcrProcessingStatus" NOT NULL DEFAULT 'QUEUED',
  "engine" VARCHAR(80),
  "engineVersion" VARCHAR(80),
  "detectedDocumentType" VARCHAR(60),
  "languageHints" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "pageCount" INTEGER,
  "attemptCount" INTEGER NOT NULL DEFAULT 0,
  "errorCode" VARCHAR(80),
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "OcrProcessingJob_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DocumentExtractedField" (
  "id" TEXT NOT NULL,
  "ocrJobId" TEXT NOT NULL,
  "fieldType" VARCHAR(60) NOT NULL,
  "valueCiphertext" TEXT NOT NULL,
  "valueIv" VARCHAR(32) NOT NULL,
  "valueTag" VARCHAR(32) NOT NULL,
  "pageNumber" INTEGER NOT NULL,
  "evidenceCiphertext" TEXT NOT NULL,
  "evidenceIv" VARCHAR(32) NOT NULL,
  "evidenceTag" VARCHAR(32) NOT NULL,
  "confidence" DOUBLE PRECISION NOT NULL,
  "reviewStatus" "ExtractedFieldReviewStatus" NOT NULL DEFAULT 'PENDING',
  "correctedValueCiphertext" TEXT,
  "correctedValueIv" VARCHAR(32),
  "correctedValueTag" VARCHAR(32),
  "reviewedBy" VARCHAR(160),
  "reviewedAt" TIMESTAMP(3),
  "reviewNote" VARCHAR(500),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DocumentExtractedField_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OcrProcessingJob_accountId_idempotencyKey_key" ON "OcrProcessingJob"("accountId", "idempotencyKey");
CREATE INDEX "OcrProcessingJob_status_createdAt_idx" ON "OcrProcessingJob"("status", "createdAt");
CREATE INDEX "OcrProcessingJob_artifactId_createdAt_idx" ON "OcrProcessingJob"("artifactId", "createdAt");
CREATE INDEX "OcrProcessingJob_accountId_createdAt_idx" ON "OcrProcessingJob"("accountId", "createdAt");
CREATE INDEX "DocumentExtractedField_ocrJobId_reviewStatus_idx" ON "DocumentExtractedField"("ocrJobId", "reviewStatus");
CREATE INDEX "DocumentExtractedField_fieldType_reviewStatus_idx" ON "DocumentExtractedField"("fieldType", "reviewStatus");

ALTER TABLE "OcrProcessingJob" ADD CONSTRAINT "OcrProcessingJob_artifactId_fkey"
  FOREIGN KEY ("artifactId") REFERENCES "DocumentArtifact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OcrProcessingJob" ADD CONSTRAINT "OcrProcessingJob_accountId_fkey"
  FOREIGN KEY ("accountId") REFERENCES "CustomerAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DocumentExtractedField" ADD CONSTRAINT "DocumentExtractedField_ocrJobId_fkey"
  FOREIGN KEY ("ocrJobId") REFERENCES "OcrProcessingJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;
