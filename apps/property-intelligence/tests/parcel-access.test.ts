import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { authorizeParcelAccessByPurchase } from "../lib/payments/parcel-access";

test("parcel access requires verified session and active, paid, unrefunded entitlement", async () => {
  const token = "s".repeat(48);
  const now = new Date("2026-12-08T12:00:00.000Z");
  const session = {
    id: "session-1",
    accountId: "account-1",
    expiresAt: new Date("2026-12-08T13:00:00.000Z"),
    revokedAt: null,
    account: {
      id: "account-1", disabledAt: null,
      emailVerifiedAt: now, phoneVerifiedAt: null
    }
  };
  let entitlement: any = {
    id: "entitlement-1",
    parcelId: "internal-parcel-id",
    purchaseOrderId: "purchase-order-1"
  };
  let whereSeen: any;
  const db = {
    customerSession: {
      findUnique: async ({ where }: any) =>
        where.tokenHash === createHash("sha256").update(token).digest("hex") ? session : null,
      update: async () => undefined
    },
    parcelEntitlement: {
      findFirst: async ({ where }: any) => { whereSeen = where; return entitlement; }
    }
  };
  const result = await authorizeParcelAccessByPurchase(db as never, {
    sessionToken: token, purchaseOrderId: "purchase-order-1"
  }, now);
  assert.deepEqual(result, {
    outcome: "ENTITLED",
    accountId: "account-1",
    parcelId: "internal-parcel-id",
    entitlementId: "entitlement-1",
    purchaseOrderId: "purchase-order-1"
  });
  assert.equal(whereSeen.accountId, "account-1");
  assert.equal(whereSeen.status, "ACTIVE");
  assert.equal(whereSeen.purchaseOrder.is.status, "PAID");
  assert.equal(whereSeen.purchaseOrder.is.refundedAt, null);

  entitlement = null;
  assert.deepEqual(await authorizeParcelAccessByPurchase(db as never, {
    sessionToken: token, purchaseOrderId: "purchase-order-1"
  }, now), { outcome: "ACCESS_DENIED" });
  assert.deepEqual(await authorizeParcelAccessByPurchase(db as never, {
    sessionToken: null, purchaseOrderId: "purchase-order-1"
  }, now), { outcome: "AUTHENTICATION_REQUIRED" });
  assert.deepEqual(await authorizeParcelAccessByPurchase(db as never, {
    sessionToken: token, purchaseOrderId: " "
  }, now), { outcome: "INVALID_REQUEST" });
});
