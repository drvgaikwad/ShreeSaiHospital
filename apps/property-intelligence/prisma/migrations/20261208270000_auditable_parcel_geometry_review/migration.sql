ALTER TABLE "ParcelGeometry"
  ADD COLUMN "reviewedBy" VARCHAR(160),
  ADD COLUMN "reviewedAt" TIMESTAMP(3),
  ADD COLUMN "verificationNote" VARCHAR(1000);

CREATE INDEX "ParcelGeometry_verificationStatus_reviewedAt_idx"
  ON "ParcelGeometry"("verificationStatus", "reviewedAt");
