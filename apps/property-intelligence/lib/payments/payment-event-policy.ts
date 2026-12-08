export type PaymentOrderSnapshot = {
  provider: string;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  status: string;
  amountPaise: number;
  currency: string;
  refundedAt: Date | null;
};

export type VerifiedPaymentEvent = {
  signatureVerified: boolean;
  provider: string;
  providerOrderId: string;
  providerPaymentId: string;
  amountPaise: number;
  currency: string;
};

export type VerifiedRefundEvent = {
  signatureVerified: boolean;
  provider: string;
  providerPaymentId: string;
  amountPaise: number;
  currency: string;
};

/**
 * Validate a payment event only after the provider adapter has verified its
 * signature and replay/timestamp policy. This is a second, order-level gate.
 * It does not itself authenticate a webhook or grant an entitlement.
 */
export function isVerifiedPaymentMatch(
  order: PaymentOrderSnapshot,
  event: VerifiedPaymentEvent
): boolean {
  return event.signatureVerified === true
    && nonEmpty(order.provider)
    && order.provider === event.provider
    && nonEmpty(order.providerOrderId)
    && order.providerOrderId === event.providerOrderId
    && nonEmpty(event.providerPaymentId)
    && (order.status === "CREATED" || order.status === "PENDING")
    && order.refundedAt === null
    && Number.isSafeInteger(order.amountPaise)
    && order.amountPaise > 0
    && Number.isSafeInteger(event.amountPaise)
    && event.amountPaise === order.amountPaise
    && normaliseCurrency(event.currency) === normaliseCurrency(order.currency);
}

/**
 * Refunds are accepted only from a separately verified provider event and
 * only when they identify the exact payment and full expected order amount.
 * Partial refunds need a distinct ledger model and must not silently revoke
 * a full parcel entitlement.
 */
export function isVerifiedFullRefundMatch(
  order: PaymentOrderSnapshot,
  event: VerifiedRefundEvent
): boolean {
  return event.signatureVerified === true
    && order.provider === event.provider
    && nonEmpty(order.providerPaymentId)
    && order.providerPaymentId === event.providerPaymentId
    && order.status === "PAID"
    && order.refundedAt === null
    && Number.isSafeInteger(order.amountPaise)
    && order.amountPaise > 0
    && Number.isSafeInteger(event.amountPaise)
    && event.amountPaise === order.amountPaise
    && normaliseCurrency(event.currency) === normaliseCurrency(order.currency);
}

function nonEmpty(value: string | null | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function normaliseCurrency(value: string): string {
  return value.trim().toUpperCase();
}
