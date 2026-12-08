CREATE TYPE "DocumentRetrievalStatus" AS ENUM ('QUEUED','AUTHORIZATION_REQUIRED','IN_PROGRESS','RETRIEVED','EMPTY','FAILED','CANCELLED','MANUAL_REVIEW');
CREATE TYPE "DocumentArtifactStatus" AS ENUM ('QUARANTINED','SCANNED','AVAILABLE','REJECTED','DELETED');

CREATE TABLE "DocumentRetrievalJob" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "parcelId" TEXT NOT NULL,
  "purchaseOrderId" TEXT NOT NULL,
  "sourceRegistryId" TEXT NOT NULL,
  "requestedRecordType" VARCHAR(80) NOT NULL,
  "accessMethod" "SourceAccessMethod" NOT NULL,
  "authorizationReference" VARCHAR(500),
  "customerAuthorizationConfirmedAt" TIMESTAMP(3),
  "idempotencyKey" VARCHAR(128) NOT NULL,
  "status" "DocumentRetrievalStatus" NOT NULL DEFAULT 'QUEUED',
  "operatorNote" VARCHAR(1000),
  "failureCode" VARCHAR(80),
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DocumentRetrievalJob_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DocumentArtifact" (
  "id" TEXT NOT NULL,
  "retrievalJobId" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "parcelId" TEXT NOT NULL,
  "sourceRegistryId" TEXT NOT NULL,
  "sourceRecordId" TEXT,
  "storageObjectKey" VARCHAR(512) NOT NULL,
  "originalFileName" VARCHAR(240),
  "mimeType" VARCHAR(100) NOT NULL,
  "byteSize" BIGINT NOT NULL,
  "sha256" VARCHAR(64) NOT NULL,
  "status" "DocumentArtifactStatus" NOT NULL DEFAULT 'QUARANTINED',
  "encryptionKeyVersion" VARCHAR(80) NOT NULL,
  "malwareScanResult" VARCHAR(40),
  "scannedAt" TIMESTAMP(3),
  "availableAt" TIMESTAMP(3),
  "sourcePublishedAt" TIMESTAMP(3),
  "retrievedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "retentionUntil" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DocumentArtifact_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DocumentRetrievalEvent" (
  "id" TEXT NOT NULL,
  "retrievalJobId" TEXT NOT NULL,
  "eventType" VARCHAR(60) NOT NULL,
  "detail" VARCHAR(500),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DocumentRetrievalEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DocumentRetrievalJob_accountId_idempotencyKey_key" ON "DocumentRetrievalJob"("accountId","idempotencyKey");
CREATE INDEX "DocumentRetrievalJob_accountId_createdAt_idx" ON "DocumentRetrievalJob"("accountId","createdAt");
CREATE INDEX "DocumentRetrievalJob_parcelId_status_idx" ON "DocumentRetrievalJob"("parcelId","status");
CREATE INDEX "DocumentRetrievalJob_sourceRegistryId_status_idx" ON "DocumentRetrievalJob"("sourceRegistryId","status");
CREATE INDEX "DocumentRetrievalJob_status_createdAt_idx" ON "DocumentRetrievalJob"("status","createdAt");

CREATE INDEX "DocumentArtifact_accountId_status_retrievedAt_idx" ON "DocumentArtifact"("accountId","status","retrievedAt");
CREATE INDEX "DocumentArtifact_parcelId_retrievedAt_idx" ON "DocumentArtifact"("parcelId","retrievedAt");
CREATE INDEX "DocumentArtifact_retrievalJobId_status_idx" ON "DocumentArtifact"("retrievalJobId","status");
CREATE INDEX "DocumentArtifact_sourceRegistryId_retrievedAt_idx" ON "DocumentArtifact"("sourceRegistryId","retrievedAt");
CREATE INDEX "DocumentRetrievalEvent_retrievalJobId_createdAt_idx" ON "DocumentRetrievalEvent"("retrievalJobId","createdAt");

ALTER TABLE "DocumentRetrievalJob" ADD CONSTRAINT "DocumentRetrievalJob_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "CustomerAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DocumentRetrievalJob" ADD CONSTRAINT "DocumentRetrievalJob_parcelId_fkey" FOREIGN KEY ("parcelId") REFERENCES "PropertyParcel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DocumentRetrievalJob" ADD CONSTRAINT "DocumentRetrievalJob_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "ParcelPurchaseOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DocumentRetrievalJob" ADD CONSTRAINT "DocumentRetrievalJob_sourceRegistryId_fkey" FOREIGN KEY ("sourceRegistryId") REFERENCES "SourceRegistry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "DocumentArtifact" ADD CONSTRAINT "DocumentArtifact_retrievalJobId_fkey" FOREIGN KEY ("retrievalJobId") REFERENCES "DocumentRetrievalJob"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DocumentArtifact" ADD CONSTRAINT "DocumentArtifact_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "CustomerAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DocumentArtifact" ADD CONSTRAINT "DocumentArtifact_parcelId_fkey" FOREIGN KEY ("parcelId") REFERENCES "PropertyParcel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DocumentArtifact" ADD CONSTRAINT "DocumentArtifact_sourceRegistryId_fkey" FOREIGN KEY ("sourceRegistryId") REFERENCES "SourceRegistry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "DocumentRetrievalEvent" ADD CONSTRAINT "DocumentRetrievalEvent_retrievalJobId_fkey" FOREIGN KEY ("retrievalJobId") REFERENCES "DocumentRetrievalJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;
