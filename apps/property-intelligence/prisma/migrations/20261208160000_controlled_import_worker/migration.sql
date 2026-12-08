ALTER TABLE "SourceRecord" DROP CONSTRAINT "SourceRecord_sourceRegistryId_externalRecordKey_key";
CREATE TABLE "ImportBatch" (
  "id" TEXT PRIMARY KEY,
  "sourceRegistryId" TEXT NOT NULL REFERENCES "SourceRegistry"("id"),
  "accessMethod" "SourceAccessMethod" NOT NULL,
  "authorizationReference" VARCHAR(500),
  "importedBy" VARCHAR(160) NOT NULL,
  "payloadHash" VARCHAR(64) NOT NULL,
  "recordCount" INTEGER NOT NULL,
  "importedCount" INTEGER NOT NULL DEFAULT 0,
  "skippedCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "ImportBatch_sourceRegistryId_createdAt_idx" ON "ImportBatch"("sourceRegistryId","createdAt");
CREATE TABLE "ImportAuditEvent" (
  "id" TEXT PRIMARY KEY,
  "importBatchId" TEXT NOT NULL REFERENCES "ImportBatch"("id") ON DELETE CASCADE,
  "action" VARCHAR(60) NOT NULL,
  "detail" VARCHAR(500),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "ImportAuditEvent_importBatchId_createdAt_idx" ON "ImportAuditEvent"("importBatchId","createdAt");
ALTER TABLE "SourceRecord" ADD COLUMN "importBatchId" TEXT REFERENCES "ImportBatch"("id");
CREATE UNIQUE INDEX "SourceRecord_sourceRegistryId_externalRecordKey_contentHash_key"
  ON "SourceRecord"("sourceRegistryId","externalRecordKey","contentHash");
CREATE INDEX "SourceRecord_sourceRegistryId_externalRecordKey_retrievedAt_idx"
  ON "SourceRecord"("sourceRegistryId","externalRecordKey","retrievedAt");
