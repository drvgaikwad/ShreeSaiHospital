import type { PrismaClient } from "@prisma/client";
import { authenticateCustomerSession } from "@/lib/auth/customer-session";

export type ParcelAccessResult =
  | { outcome: "ENTITLED"; accountId: string; parcelId: string; entitlementId: string; purchaseOrderId: string }
  | { outcome: "AUTHENTICATION_REQUIRED" | "INVALID_REQUEST" | "ACCESS_DENIED" };

/**
 * Server-only entitlement gate for future parcel/document endpoints.
 * The returned parcelId is an internal value and must never be serialized
 * directly to a client. The caller may use it to fetch permitted data.
 */
export async function authorizeParcelAccessByPurchase(
  db: PrismaClient,
  input: { sessionToken: string | null; purchaseOrderId: string },
  now = new Date()
): Promise<ParcelAccessResult> {
  if (!input.purchaseOrderId || input.purchaseOrderId.length > 128
      || input.purchaseOrderId.trim() !== input.purchaseOrderId) {
    return { outcome: "INVALID_REQUEST" };
  }
  const customer = await authenticateCustomerSession(db, input.sessionToken, now);
  if (!customer) return { outcome: "AUTHENTICATION_REQUIRED" };

  const entitlement = await db.parcelEntitlement.findFirst({
    where: {
      purchaseOrderId: input.purchaseOrderId,
      accountId: customer.accountId,
      status: "ACTIVE",
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      purchaseOrder: {
        is: {
          accountId: customer.accountId,
          status: "PAID",
          refundedAt: null
        }
      }
    },
    select: {
      id: true,
      parcelId: true,
      purchaseOrderId: true
    }
  });
  if (!entitlement) return { outcome: "ACCESS_DENIED" };
  return {
    outcome: "ENTITLED",
    accountId: customer.accountId,
    parcelId: entitlement.parcelId,
    entitlementId: entitlement.id,
    purchaseOrderId: entitlement.purchaseOrderId
  };
}
