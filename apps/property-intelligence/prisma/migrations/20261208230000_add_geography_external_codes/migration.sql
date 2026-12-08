CREATE TABLE "GeographyExternalCode" (
    "id" TEXT NOT NULL,
    "sourceSystem" VARCHAR(40) NOT NULL,
    "entityType" VARCHAR(20) NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "sourceRegistryId" TEXT NOT NULL,
    "sourceBatchId" TEXT NOT NULL,
    "stateId" TEXT,
    "districtId" TEXT,
    "talukaId" TEXT,
    "villageId" TEXT,
    "retrievedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GeographyExternalCode_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GeographyExternalCode_sourceSystem_entityType_code_key"
ON "GeographyExternalCode"("sourceSystem", "entityType", "code");
CREATE INDEX "GeographyExternalCode_stateId_sourceSystem_idx"
ON "GeographyExternalCode"("stateId", "sourceSystem");
CREATE INDEX "GeographyExternalCode_districtId_sourceSystem_idx"
ON "GeographyExternalCode"("districtId", "sourceSystem");
CREATE INDEX "GeographyExternalCode_talukaId_sourceSystem_idx"
ON "GeographyExternalCode"("talukaId", "sourceSystem");
CREATE INDEX "GeographyExternalCode_villageId_sourceSystem_idx"
ON "GeographyExternalCode"("villageId", "sourceSystem");
CREATE INDEX "GeographyExternalCode_sourceBatchId_idx"
ON "GeographyExternalCode"("sourceBatchId");

ALTER TABLE "GeographyExternalCode" ADD CONSTRAINT "GeographyExternalCode_sourceRegistryId_fkey"
FOREIGN KEY ("sourceRegistryId") REFERENCES "SourceRegistry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "GeographyExternalCode" ADD CONSTRAINT "GeographyExternalCode_sourceBatchId_fkey"
FOREIGN KEY ("sourceBatchId") REFERENCES "GeographyImportBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "GeographyExternalCode" ADD CONSTRAINT "GeographyExternalCode_stateId_fkey"
FOREIGN KEY ("stateId") REFERENCES "State"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GeographyExternalCode" ADD CONSTRAINT "GeographyExternalCode_districtId_fkey"
FOREIGN KEY ("districtId") REFERENCES "District"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GeographyExternalCode" ADD CONSTRAINT "GeographyExternalCode_talukaId_fkey"
FOREIGN KEY ("talukaId") REFERENCES "Taluka"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GeographyExternalCode" ADD CONSTRAINT "GeographyExternalCode_villageId_fkey"
FOREIGN KEY ("villageId") REFERENCES "Village"("id") ON DELETE CASCADE ON UPDATE CASCADE;
