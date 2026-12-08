CREATE TABLE "ParcelGeometry" (
  "id" TEXT NOT NULL,
  "parcelId" TEXT NOT NULL,
  "sourceRegistryId" TEXT NOT NULL,
  "importBatchId" TEXT,
  "sourceFeatureKey" VARCHAR(180),
  "geometryType" VARCHAR(30) NOT NULL,
  "geometry" JSONB NOT NULL,
  "crs" VARCHAR(40) NOT NULL DEFAULT 'EPSG:4326',
  "minLongitude" DOUBLE PRECISION NOT NULL,
  "minLatitude" DOUBLE PRECISION NOT NULL,
  "maxLongitude" DOUBLE PRECISION NOT NULL,
  "maxLatitude" DOUBLE PRECISION NOT NULL,
  "positionalAccuracyM" DOUBLE PRECISION,
  "verificationStatus" VARCHAR(30) NOT NULL DEFAULT 'UNREVIEWED',
  "licenseNote" VARCHAR(500),
  "sourceCapturedAt" TIMESTAMP(3),
  "retrievedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ParcelGeometry_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ParcelGeometry_parcelId_retrievedAt_idx" ON "ParcelGeometry"("parcelId", "retrievedAt");
CREATE INDEX "ParcelGeometry_sourceRegistryId_verificationStatus_idx" ON "ParcelGeometry"("sourceRegistryId", "verificationStatus");
CREATE INDEX "ParcelGeometry_minLongitude_minLatitude_idx" ON "ParcelGeometry"("minLongitude", "minLatitude");
CREATE INDEX "ParcelGeometry_maxLongitude_maxLatitude_idx" ON "ParcelGeometry"("maxLongitude", "maxLatitude");

ALTER TABLE "ParcelGeometry" ADD CONSTRAINT "ParcelGeometry_parcelId_fkey"
FOREIGN KEY ("parcelId") REFERENCES "PropertyParcel"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ParcelGeometry" ADD CONSTRAINT "ParcelGeometry_sourceRegistryId_fkey"
FOREIGN KEY ("sourceRegistryId") REFERENCES "SourceRegistry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ParcelGeometry" ADD CONSTRAINT "ParcelGeometry_importBatchId_fkey"
FOREIGN KEY ("importBatchId") REFERENCES "ImportBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;
