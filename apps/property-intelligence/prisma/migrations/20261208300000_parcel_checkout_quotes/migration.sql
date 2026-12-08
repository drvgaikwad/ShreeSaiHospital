CREATE TYPE "ParcelCheckoutQuoteStatus" AS ENUM ('ACTIVE', 'CONVERTED', 'EXPIRED', 'CANCELLED');
CREATE TABLE "ParcelCheckoutQuote" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "parcelId" TEXT NOT NULL,
  "discoveryTokenHash" VARCHAR(64) NOT NULL,
  "idempotencyKey" VARCHAR(128) NOT NULL,
  "amountPaise" INTEGER NOT NULL,
  "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
  "priceVersion" VARCHAR(40) NOT NULL,
  "status" "ParcelCheckoutQuoteStatus" NOT NULL DEFAULT 'ACTIVE',
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "convertedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ParcelCheckoutQuote_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ParcelCheckoutQuote_discoveryTokenHash_key" ON "ParcelCheckoutQuote"("discoveryTokenHash");
CREATE UNIQUE INDEX "ParcelCheckoutQuote_idempotencyKey_key" ON "ParcelCheckoutQuote"("idempotencyKey");
CREATE INDEX "ParcelCheckoutQuote_accountId_status_expiresAt_idx" ON "ParcelCheckoutQuote"("accountId", "status", "expiresAt");
CREATE INDEX "ParcelCheckoutQuote_parcelId_createdAt_idx" ON "ParcelCheckoutQuote"("parcelId", "createdAt");
-- Prevent two simultaneous active quotes for the same customer + parcel.
CREATE UNIQUE INDEX "ParcelCheckoutQuote_one_active_per_customer_parcel_key"
ON "ParcelCheckoutQuote"("accountId", "parcelId") WHERE "status" = 'ACTIVE';
ALTER TABLE "ParcelCheckoutQuote" ADD CONSTRAINT "ParcelCheckoutQuote_accountId_fkey"
FOREIGN KEY ("accountId") REFERENCES "CustomerAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ParcelCheckoutQuote" ADD CONSTRAINT "ParcelCheckoutQuote_parcelId_fkey"
FOREIGN KEY ("parcelId") REFERENCES "PropertyParcel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
