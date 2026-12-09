CREATE TABLE "DocumentExtractedFieldReviewEvent" (
  "id" TEXT NOT NULL,
  "ocrJobId" TEXT NOT NULL,
  "fieldId" TEXT NOT NULL,
  "reviewerId" VARCHAR(160) NOT NULL,
  "action" VARCHAR(20) NOT NULL,
  "previousStatus" "ExtractedFieldReviewStatus" NOT NULL,
  "nextStatus" "ExtractedFieldReviewStatus" NOT NULL,
  "note" VARCHAR(500),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DocumentExtractedFieldReviewEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "DocumentExtractedFieldReviewEvent_ocrJobId_createdAt_idx" ON "DocumentExtractedFieldReviewEvent"("ocrJobId", "createdAt");
CREATE INDEX "DocumentExtractedFieldReviewEvent_fieldId_createdAt_idx" ON "DocumentExtractedFieldReviewEvent"("fieldId", "createdAt");
ALTER TABLE "DocumentExtractedFieldReviewEvent" ADD CONSTRAINT "DocumentExtractedFieldReviewEvent_ocrJobId_fkey" FOREIGN KEY ("ocrJobId") REFERENCES "OcrProcessingJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;
