ALTER TABLE "GeographyExternalCode"
  ADD COLUMN "mappingStatus" VARCHAR(24) NOT NULL DEFAULT 'UNRESOLVED',
  ADD COLUMN "matchMethod" VARCHAR(40),
  ADD COLUMN "reviewedBy" VARCHAR(160),
  ADD COLUMN "reviewNote" VARCHAR(500);

CREATE INDEX "GeographyExternalCode_mappingStatus_sourceSystem_idx"
  ON "GeographyExternalCode"("mappingStatus", "sourceSystem");
