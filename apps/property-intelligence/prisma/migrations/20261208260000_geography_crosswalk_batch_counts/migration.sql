ALTER TABLE "GeographyImportBatch"
  ADD COLUMN "crosswalkApprovedCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "crosswalkUnresolvedCount" INTEGER NOT NULL DEFAULT 0;
