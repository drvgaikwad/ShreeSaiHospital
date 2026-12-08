CREATE TYPE "ParcelPurchaseStatus" AS ENUM ('CREATED', 'PENDING', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDED');
CREATE TYPE "ParcelEntitlementStatus" AS ENUM ('ACTIVE', 'REVOKED', 'EXPIRED');
CREATE TYPE "PaymentWebhookStatus" AS ENUM ('RECEIVED', 'PROCESSED', 'REJECTED', 'FAILED');

CREATE TABLE "CustomerAccount" (
  "id" TEXT NOT NULL,
  "email" VARCHAR(254),
  "phoneE164" VARCHAR(20),
  "emailVerifiedAt" TIMESTAMP(3),
  "phoneVerifiedAt" TIMESTAMP(3),
  "disabledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CustomerAccount_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CustomerAccount_email_key" ON "CustomerAccount"("email");
CREATE UNIQUE INDEX "CustomerAccount_phoneE164_key" ON "CustomerAccount"("phoneE164");
CREATE INDEX "CustomerAccount_createdAt_idx" ON "CustomerAccount"("createdAt");

CREATE TABLE "CustomerSession" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "tokenHash" VARCHAR(128) NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  "lastSeenAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CustomerSession_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CustomerSession_tokenHash_key" ON "CustomerSession"("tokenHash");
CREATE INDEX "CustomerSession_accountId_expiresAt_idx" ON "CustomerSession"("accountId", "expiresAt");
ALTER TABLE "CustomerSession" ADD CONSTRAINT "CustomerSession_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "CustomerAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ParcelPurchaseOrder" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "parcelId" TEXT NOT NULL,
  "idempotencyKey" VARCHAR(128) NOT NULL,
  "provider" VARCHAR(40) NOT NULL,
  "providerOrderId" VARCHAR(180),
  "providerPaymentId" VARCHAR(180),
  "status" "ParcelPurchaseStatus" NOT NULL DEFAULT 'CREATED',
  "amountPaise" INTEGER NOT NULL,
  "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
  "description" VARCHAR(300),
  "paidAt" TIMESTAMP(3),
  "refundedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ParcelPurchaseOrder_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ParcelPurchaseOrder_idempotencyKey_key" ON "ParcelPurchaseOrder"("idempotencyKey");
CREATE UNIQUE INDEX "ParcelPurchaseOrder_providerOrderId_key" ON "ParcelPurchaseOrder"("providerOrderId");
CREATE UNIQUE INDEX "ParcelPurchaseOrder_providerPaymentId_key" ON "ParcelPurchaseOrder"("providerPaymentId");
CREATE INDEX "ParcelPurchaseOrder_accountId_createdAt_idx" ON "ParcelPurchaseOrder"("accountId", "createdAt");
CREATE INDEX "ParcelPurchaseOrder_parcelId_status_idx" ON "ParcelPurchaseOrder"("parcelId", "status");
ALTER TABLE "ParcelPurchaseOrder" ADD CONSTRAINT "ParcelPurchaseOrder_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "CustomerAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ParcelPurchaseOrder" ADD CONSTRAINT "ParcelPurchaseOrder_parcelId_fkey" FOREIGN KEY ("parcelId") REFERENCES "PropertyParcel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "ParcelEntitlement" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "parcelId" TEXT NOT NULL,
  "purchaseOrderId" TEXT NOT NULL,
  "status" "ParcelEntitlementStatus" NOT NULL DEFAULT 'ACTIVE',
  "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  "revocationReason" VARCHAR(300),
  CONSTRAINT "ParcelEntitlement_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ParcelEntitlement_purchaseOrderId_key" ON "ParcelEntitlement"("purchaseOrderId");
CREATE UNIQUE INDEX "ParcelEntitlement_accountId_parcelId_key" ON "ParcelEntitlement"("accountId", "parcelId");
CREATE INDEX "ParcelEntitlement_accountId_status_expiresAt_idx" ON "ParcelEntitlement"("accountId", "status", "expiresAt");
CREATE INDEX "ParcelEntitlement_parcelId_status_idx" ON "ParcelEntitlement"("parcelId", "status");
ALTER TABLE "ParcelEntitlement" ADD CONSTRAINT "ParcelEntitlement_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "CustomerAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ParcelEntitlement" ADD CONSTRAINT "ParcelEntitlement_parcelId_fkey" FOREIGN KEY ("parcelId") REFERENCES "PropertyParcel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ParcelEntitlement" ADD CONSTRAINT "ParcelEntitlement_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "ParcelPurchaseOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "PaymentWebhookEvent" (
  "id" TEXT NOT NULL,
  "provider" VARCHAR(40) NOT NULL,
  "providerEventId" VARCHAR(180) NOT NULL,
  "payloadHash" VARCHAR(64) NOT NULL,
  "status" "PaymentWebhookStatus" NOT NULL DEFAULT 'RECEIVED',
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processedAt" TIMESTAMP(3),
  "failureCode" VARCHAR(80),
  "purchaseOrderId" TEXT,
  CONSTRAINT "PaymentWebhookEvent_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PaymentWebhookEvent_provider_providerEventId_key" ON "PaymentWebhookEvent"("provider", "providerEventId");
CREATE INDEX "PaymentWebhookEvent_status_receivedAt_idx" ON "PaymentWebhookEvent"("status", "receivedAt");
CREATE INDEX "PaymentWebhookEvent_purchaseOrderId_idx" ON "PaymentWebhookEvent"("purchaseOrderId");
ALTER TABLE "PaymentWebhookEvent" ADD CONSTRAINT "PaymentWebhookEvent_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "ParcelPurchaseOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

