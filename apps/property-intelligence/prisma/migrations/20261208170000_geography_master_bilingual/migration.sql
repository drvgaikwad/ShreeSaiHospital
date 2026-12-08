UPDATE "PropertyParcel" SET "subDivision" = '' WHERE "subDivision" IS NULL;
ALTER TABLE "PropertyParcel" ALTER COLUMN "subDivision" SET DEFAULT '';
ALTER TABLE "PropertyParcel" ALTER COLUMN "subDivision" SET NOT NULL;
ALTER TABLE "State" ADD COLUMN "sourceBatchId" TEXT;
ALTER TABLE "District" ADD COLUMN "sourceBatchId" TEXT;
ALTER TABLE "Taluka" ADD COLUMN "sourceBatchId" TEXT;
ALTER TABLE "Village" ADD COLUMN "sourceBatchId" TEXT;
CREATE UNIQUE INDEX "District_stateId_code_key" ON "District"("stateId","code");
CREATE UNIQUE INDEX "Taluka_districtId_code_key" ON "Taluka"("districtId","code");
CREATE UNIQUE INDEX "Village_talukaId_localCode_key" ON "Village"("talukaId","localCode");
CREATE TABLE "GeographyImportBatch" (
 "id" TEXT PRIMARY KEY, "sourceRegistryId" TEXT NOT NULL REFERENCES "SourceRegistry"("id"),
 "accessMethod" "SourceAccessMethod" NOT NULL, "authorizationReference" VARCHAR(500),
 "importedBy" VARCHAR(160) NOT NULL, "payloadHash" VARCHAR(64) NOT NULL,
 "stateCode" VARCHAR(10) NOT NULL, "districtCode" VARCHAR(30) NOT NULL,
 "sourcePublishedAt" TIMESTAMP(3), "retrievedAt" TIMESTAMP(3) NOT NULL,
 "recordCount" INTEGER NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "GeographyImportBatch_sourceRegistryId_retrievedAt_idx" ON "GeographyImportBatch"("sourceRegistryId","retrievedAt");
CREATE INDEX "GeographyImportBatch_stateCode_districtCode_retrievedAt_idx" ON "GeographyImportBatch"("stateCode","districtCode","retrievedAt");
CREATE TABLE "GeographyAlias" (
 "id" TEXT PRIMARY KEY, "stateId" TEXT REFERENCES "State"("id") ON DELETE CASCADE,
 "districtId" TEXT REFERENCES "District"("id") ON DELETE CASCADE,
 "talukaId" TEXT REFERENCES "Taluka"("id") ON DELETE CASCADE,
 "villageId" TEXT REFERENCES "Village"("id") ON DELETE CASCADE,
 "sourceRegistryId" TEXT NOT NULL REFERENCES "SourceRegistry"("id"),
 "sourceBatchId" TEXT NOT NULL REFERENCES "GeographyImportBatch"("id"),
 "language" VARCHAR(16) NOT NULL, "script" VARCHAR(24) NOT NULL,
 "name" VARCHAR(180) NOT NULL, "normalizedName" VARCHAR(180) NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "GeographyAlias_exactly_one_parent" CHECK (
 (CASE WHEN "stateId" IS NULL THEN 0 ELSE 1 END) +
 (CASE WHEN "districtId" IS NULL THEN 0 ELSE 1 END) +
 (CASE WHEN "talukaId" IS NULL THEN 0 ELSE 1 END) +
 (CASE WHEN "villageId" IS NULL THEN 0 ELSE 1 END) = 1
 )
);
CREATE UNIQUE INDEX "GeographyAlias_stateId_language_normalizedName_key" ON "GeographyAlias"("stateId","language","normalizedName");
CREATE UNIQUE INDEX "GeographyAlias_districtId_language_normalizedName_key" ON "GeographyAlias"("districtId","language","normalizedName");
CREATE UNIQUE INDEX "GeographyAlias_talukaId_language_normalizedName_key" ON "GeographyAlias"("talukaId","language","normalizedName");
CREATE UNIQUE INDEX "GeographyAlias_villageId_language_normalizedName_key" ON "GeographyAlias"("villageId","language","normalizedName");
CREATE INDEX "GeographyAlias_normalizedName_language_idx" ON "GeographyAlias"("normalizedName","language");
ALTER TABLE "State" ADD CONSTRAINT "State_sourceBatchId_fkey" FOREIGN KEY ("sourceBatchId") REFERENCES "GeographyImportBatch"("id");
ALTER TABLE "District" ADD CONSTRAINT "District_sourceBatchId_fkey" FOREIGN KEY ("sourceBatchId") REFERENCES "GeographyImportBatch"("id");
ALTER TABLE "Taluka" ADD CONSTRAINT "Taluka_sourceBatchId_fkey" FOREIGN KEY ("sourceBatchId") REFERENCES "GeographyImportBatch"("id");
ALTER TABLE "Village" ADD CONSTRAINT "Village_sourceBatchId_fkey" FOREIGN KEY ("sourceBatchId") REFERENCES "GeographyImportBatch"("id");
