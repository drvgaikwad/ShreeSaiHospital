CREATE TABLE "ParcelDiscoveryToken" (
  "id" TEXT NOT NULL,
  "tokenHash" VARCHAR(64) NOT NULL,
  "parcelId" TEXT NOT NULL,
  "discoveryType" VARCHAR(20) NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "redeemedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ParcelDiscoveryToken_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ParcelDiscoveryToken_tokenHash_key" ON "ParcelDiscoveryToken"("tokenHash");
CREATE INDEX "ParcelDiscoveryToken_parcelId_expiresAt_idx" ON "ParcelDiscoveryToken"("parcelId", "expiresAt");
CREATE INDEX "ParcelDiscoveryToken_expiresAt_idx" ON "ParcelDiscoveryToken"("expiresAt");
ALTER TABLE "ParcelDiscoveryToken" ADD CONSTRAINT "ParcelDiscoveryToken_parcelId_fkey"
FOREIGN KEY ("parcelId") REFERENCES "PropertyParcel"("id") ON DELETE CASCADE ON UPDATE CASCADE;
