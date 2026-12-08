import {
  ParcelEntitlementStatus,
  ParcelPurchaseStatus,
  PaymentWebhookStatus,
  Prisma,
  type PrismaClient
} from "@prisma/client";
import { isVerifiedFullRefundMatch, isVerifiedPaymentMatch } from "./payment-event-policy";

type Database = PrismaClient;

export type ProviderPaymentNotification = {
  /** Set only by the server-side provider adapter after signature + replay checks. */
  signatureVerified: true;
  provider: string;
  providerEventId: string;
  payloadHash: string;
  providerOrderId: string;
  providerPaymentId: string;
  amountPaise: number;
  currency: string;
};

export type ProviderRefundNotification = {
  /** Set only by the server-side provider adapter after signature + replay checks. */
  signatureVerified: true;
  provider: string;
  providerEventId: string;
  payloadHash: string;
  providerPaymentId: string;
  amountPaise: number;
  currency: string;
};

export type PaymentProcessingResult =
  | { outcome: "ENTITLEMENT_GRANTED"; purchaseOrderId: string; entitlementId: string }
  | { outcome: "REFUND_APPLIED"; purchaseOrderId: string }
  | { outcome: "DUPLICATE_EVENT" }
  | { outcome: "REJECTED"; reason: string }
  | { outcome: "MANUAL_REVIEW"; reason: string }
  | { outcome: "RETRY"; reason: string };

const validProvider = (value: string) => /^[A-Z0-9_-]{2,40}$/.test(value);
const validOpaqueId = (value: string, max = 180) =>
  typeof value === "string" && value.length > 0 && value.length <= max && value.trim() === value;
const validHash = (value: string) => /^[a-f0-9]{64}$/i.test(value);

/**
 * Process a normalized notification from a server-side gateway adapter.
 * This function is not a webhook signature verifier and must never be called
 * with browser-submitted data. It performs order matching and DB state changes.
 */
export async function processVerifiedPayment(
  db: Database,
  notification: ProviderPaymentNotification
): Promise<PaymentProcessingResult> {
  if (!validNotification(notification) || !validOpaqueId(notification.providerOrderId)) return { outcome: "REJECTED", reason: "INVALID_NOTIFICATION" };

  try {
    return await db.$transaction(async (tx) => {
      const webhook = await tx.paymentWebhookEvent.create({
        data: {
          provider: notification.provider,
          providerEventId: notification.providerEventId,
          payloadHash: notification.payloadHash,
          status: PaymentWebhookStatus.RECEIVED
        }
      });

      const order = await tx.parcelPurchaseOrder.findUnique({
        where: { providerOrderId: notification.providerOrderId }
      });

      if (!order || order.provider !== notification.provider) {
        await tx.paymentWebhookEvent.update({
          where: { id: webhook.id },
          data: { status: PaymentWebhookStatus.REJECTED, failureCode: "ORDER_NOT_FOUND" }
        });
        return { outcome: "REJECTED", reason: "ORDER_NOT_FOUND" };
      }

      if (!isVerifiedPaymentMatch(order, notification)) {
        await tx.paymentWebhookEvent.update({
          where: { id: webhook.id },
          data: { status: PaymentWebhookStatus.REJECTED, failureCode: "PAYMENT_MISMATCH" }
        });
        return { outcome: "REJECTED", reason: "PAYMENT_MISMATCH" };
      }

      // The schema currently allows one entitlement row per account + parcel.
      // Do not overwrite prior entitlement history or silently charge twice.
      const priorEntitlement = await tx.parcelEntitlement.findUnique({
        where: { accountId_parcelId: { accountId: order.accountId, parcelId: order.parcelId } }
      });
      if (priorEntitlement) {
        await tx.paymentWebhookEvent.update({
          where: { id: webhook.id },
          data: {
            status: PaymentWebhookStatus.REJECTED,
            failureCode: "PRIOR_ENTITLEMENT_REQUIRES_REVIEW",
            purchaseOrderId: order.id
          }
        });
        return { outcome: "MANUAL_REVIEW", reason: "PRIOR_ENTITLEMENT_REQUIRES_REVIEW" };
      }

      const changed = await tx.parcelPurchaseOrder.updateMany({
        where: {
          id: order.id,
          status: { in: [ParcelPurchaseStatus.CREATED, ParcelPurchaseStatus.PENDING] },
          providerOrderId: notification.providerOrderId,
          amountPaise: notification.amountPaise,
          currency: order.currency
        },
        data: {
          status: ParcelPurchaseStatus.PAID,
          providerPaymentId: notification.providerPaymentId,
          paidAt: new Date()
        }
      });
      if (changed.count !== 1) {
        await tx.paymentWebhookEvent.update({
          where: { id: webhook.id },
          data: {
            status: PaymentWebhookStatus.REJECTED,
            failureCode: "ORDER_STATE_CHANGED",
            purchaseOrderId: order.id
          }
        });
        return { outcome: "RETRY", reason: "ORDER_STATE_CHANGED" };
      }

      const entitlement = await tx.parcelEntitlement.create({
        data: {
          accountId: order.accountId,
          parcelId: order.parcelId,
          purchaseOrderId: order.id,
          status: ParcelEntitlementStatus.ACTIVE
        }
      });

      await tx.paymentWebhookEvent.update({
        where: { id: webhook.id },
        data: {
          status: PaymentWebhookStatus.PROCESSED,
          processedAt: new Date(),
          purchaseOrderId: order.id
        }
      });

      return {
        outcome: "ENTITLEMENT_GRANTED",
        purchaseOrderId: order.id,
        entitlementId: entitlement.id
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    return classifyTransactionError(db, error, notification.provider, notification.providerEventId);
  }
}

/**
 * Applies a full refund only after the provider adapter has authenticated the
 * refund notification. Partial refunds are intentionally unsupported.
 */
export async function processVerifiedFullRefund(
  db: Database,
  notification: ProviderRefundNotification
): Promise<PaymentProcessingResult> {
  if (!validNotification(notification)) return { outcome: "REJECTED", reason: "INVALID_NOTIFICATION" };

  try {
    return await db.$transaction(async (tx) => {
      const webhook = await tx.paymentWebhookEvent.create({
        data: {
          provider: notification.provider,
          providerEventId: notification.providerEventId,
          payloadHash: notification.payloadHash,
          status: PaymentWebhookStatus.RECEIVED
        }
      });

      const order = await tx.parcelPurchaseOrder.findUnique({
        where: { providerPaymentId: notification.providerPaymentId }
      });

      if (!order || order.provider !== notification.provider) {
        await tx.paymentWebhookEvent.update({
          where: { id: webhook.id },
          data: { status: PaymentWebhookStatus.REJECTED, failureCode: "PAYMENT_NOT_FOUND" }
        });
        return { outcome: "REJECTED", reason: "PAYMENT_NOT_FOUND" };
      }

      if (!isVerifiedFullRefundMatch(order, notification)) {
        await tx.paymentWebhookEvent.update({
          where: { id: webhook.id },
          data: {
            status: PaymentWebhookStatus.REJECTED,
            failureCode: "REFUND_MISMATCH",
            purchaseOrderId: order.id
          }
        });
        return { outcome: "REJECTED", reason: "REFUND_MISMATCH" };
      }

      const now = new Date();
      const changed = await tx.parcelPurchaseOrder.updateMany({
        where: {
          id: order.id,
          status: ParcelPurchaseStatus.PAID,
          providerPaymentId: notification.providerPaymentId,
          refundedAt: null
        },
        data: { status: ParcelPurchaseStatus.REFUNDED, refundedAt: now }
      });

      if (changed.count !== 1) {
        await tx.paymentWebhookEvent.update({
          where: { id: webhook.id },
          data: {
            status: PaymentWebhookStatus.REJECTED,
            failureCode: "REFUND_STATE_CHANGED",
            purchaseOrderId: order.id
          }
        });
        return { outcome: "RETRY", reason: "REFUND_STATE_CHANGED" };
      }

      await tx.parcelEntitlement.updateMany({
        where: {
          purchaseOrderId: order.id,
          status: ParcelEntitlementStatus.ACTIVE
        },
        data: {
          status: ParcelEntitlementStatus.REVOKED,
          revokedAt: now,
          revocationReason: "FULL_PROVIDER_REFUND"
        }
      });

      await tx.paymentWebhookEvent.update({
        where: { id: webhook.id },
        data: {
          status: PaymentWebhookStatus.PROCESSED,
          processedAt: now,
          purchaseOrderId: order.id
        }
      });

      return { outcome: "REFUND_APPLIED", purchaseOrderId: order.id };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    return classifyTransactionError(db, error, notification.provider, notification.providerEventId);
  }
}

function validNotification(
  notification: ProviderPaymentNotification | ProviderRefundNotification
): boolean {
  return notification.signatureVerified === true
    && validProvider(notification.provider)
    && validOpaqueId(notification.providerEventId)
    && validHash(notification.payloadHash)
    && validOpaqueId(notification.providerPaymentId)
    && Number.isSafeInteger(notification.amountPaise)
    && notification.amountPaise > 0
    && /^[A-Z]{3}$/i.test(notification.currency);
}

async function classifyTransactionError(
  db: PrismaClient,
  error: unknown,
  provider: string,
  providerEventId: string
): Promise<PaymentProcessingResult> {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      const existing = await db.paymentWebhookEvent.findUnique({
        where: { provider_providerEventId: { provider, providerEventId } },
        select: { id: true, payloadHash: true }
      }).catch(() => null);
      if (existing && existing.payloadHash === (await db.paymentWebhookEvent.findUnique({
        where: { provider_providerEventId: { provider, providerEventId } },
        select: { payloadHash: true }
      }).catch(() => null))?.payloadHash) return { outcome: "DUPLICATE_EVENT" };
      if (existing) return { outcome: "MANUAL_REVIEW", reason: "EVENT_ID_PAYLOAD_CONFLICT" };
      return { outcome: "MANUAL_REVIEW", reason: "UNIQUE_CONSTRAINT_CONFLICT" };
    }
    if (error.code === "P2034") return { outcome: "RETRY", reason: "SERIALIZATION_CONFLICT" };
  }
  return { outcome: "MANUAL_REVIEW", reason: "TRANSACTION_FAILED" };
}
