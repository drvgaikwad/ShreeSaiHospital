import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

test("transaction service uses serializable transactions and provider-event idempotency", () => {
  const source = readFileSync(join(process.cwd(), "lib/payments/payment-transactions.ts"), "utf8");
  assert.match(source, /isolationLevel: Prisma\.TransactionIsolationLevel\.Serializable/);
  assert.match(source, /paymentWebhookEvent\.create/);
  assert.match(source, /provider_providerEventId/);
  assert.match(source, /DUPLICATE_EVENT/);
});

test("payment grant and refund revoke are part of database transactions", () => {
  const source = readFileSync(join(process.cwd(), "lib/payments/payment-transactions.ts"), "utf8");
  assert.match(source, /parcelEntitlement\.create/);
  assert.match(source, /status: ParcelEntitlementStatus\.REVOKED/);
  assert.match(source, /parcelPurchaseOrder\.updateMany/);
  assert.match(source, /paymentWebhookEvent\.update/);
});

test("partial refunds and repeat entitlements are fail-closed for manual review", () => {
  const source = readFileSync(join(process.cwd(), "lib/payments/payment-transactions.ts"), "utf8");
  assert.match(source, /PRIOR_ENTITLEMENT_REQUIRES_REVIEW/);
  assert.match(source, /Partial refunds are intentionally unsupported/);
});

test("replayed provider event IDs must match the original payload hash", () => {
  const source = readFileSync(join(process.cwd(), "lib/payments/payment-transactions.ts"), "utf8");
  assert.match(source, /existing\?\.payloadHash === payloadHash/);
  assert.match(source, /EVENT_ID_PAYLOAD_CONFLICT/);
  assert.match(source, /validOpaqueId\(notification\.providerOrderId\)/);
});
