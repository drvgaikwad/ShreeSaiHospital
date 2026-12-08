import type { PrismaClient } from "@prisma/client";
import { authenticateCustomerSession } from "@/lib/auth/customer-session";
import type { PaymentGatewayAdapter } from "./gateway-adapter";
import { validateGatewayOrderResponse } from "./gateway-adapter";

export type GatewayOrderResult =
  | { outcome: "GATEWAY_ORDER_READY"; purchaseOrderId: string; provider: string; providerOrderId: string; amountPaise: number; currency: "INR"; checkoutUrl?: string }
  | { outcome: "AUTHENTICATION_REQUIRED" | "INVALID_REQUEST" | "QUOTE_NOT_FOUND" | "QUOTE_EXPIRED" | "QUOTE_NOT_PAYABLE" | "ALREADY_UNLOCKED" | "PROVIDER_MISMATCH" | "GATEWAY_UNAVAILABLE" | "GATEWAY_RESPONSE_INVALID" | "MANUAL_REVIEW"; purchaseOrderId?: string };

const validKey = (value: string) => /^[A-Za-z0-9_-]{16,128}$/.test(value);

/**
 * Converts a persisted quote to one internal purchase order and asks the
 * injected provider adapter to create its external order. Adapter retries
 * must be idempotent on the stable internal order key.
 */
export async function createGatewayOrderFromQuote(
  db: PrismaClient,
  input: { sessionToken: string | null; quoteId: string; idempotencyKey: string },
  adapter: PaymentGatewayAdapter,
  now = new Date()
): Promise<GatewayOrderResult> {
  if (!input.quoteId || input.quoteId.length > 128 || !validKey(input.idempotencyKey)) {
    return { outcome: "INVALID_REQUEST" };
  }
  const customer = await authenticateCustomerSession(db, input.sessionToken, now);
  if (!customer) return { outcome: "AUTHENTICATION_REQUIRED" };
  if (!/^[A-Z0-9_-]{2,40}$/.test(adapter.provider)) return { outcome: "MANUAL_REVIEW" };

  const quote = await db.parcelCheckoutQuote.findUnique({ where: { id: input.quoteId } });
  if (!quote || quote.accountId !== customer.accountId) return { outcome: "QUOTE_NOT_FOUND" };
  if (quote.idempotencyKey !== input.idempotencyKey) return { outcome: "INVALID_REQUEST" };

  let order = await db.parcelPurchaseOrder.findUnique({ where: { checkoutQuoteId: quote.id } });
  if (order && order.provider !== adapter.provider) return { outcome: "PROVIDER_MISMATCH", purchaseOrderId: order.id };

  if (!order) {
    if (quote.status !== "ACTIVE") return { outcome: "QUOTE_NOT_PAYABLE" };
    if (quote.expiresAt <= now) return { outcome: "QUOTE_EXPIRED" };

    const entitlement = await db.parcelEntitlement.findUnique({
      where: { accountId_parcelId: { accountId: customer.accountId, parcelId: quote.parcelId } }
    });
    if (entitlement?.status === "ACTIVE" && (!entitlement.expiresAt || entitlement.expiresAt > now)) {
      return { outcome: "ALREADY_UNLOCKED" };
    }
    if (entitlement) return { outcome: "MANUAL_REVIEW" };

    try {
      order = await db.$transaction(async tx => {
        const freshQuote = await tx.parcelCheckoutQuote.findUnique({ where: { id: quote.id } });
        if (!freshQuote || freshQuote.accountId !== customer.accountId
            || freshQuote.status !== "ACTIVE" || freshQuote.expiresAt <= now) {
          throw new Error("QUOTE_STATE_CHANGED");
        }
        const created = await tx.parcelPurchaseOrder.create({
          data: {
            accountId: customer.accountId,
            parcelId: freshQuote.parcelId,
            checkoutQuoteId: freshQuote.id,
            idempotencyKey: "quote_" + freshQuote.id,
            provider: adapter.provider,
            status: "CREATED",
            amountPaise: freshQuote.amountPaise,
            currency: freshQuote.currency,
            description: "Parcel information and document retrieval"
          }
        });
        const changed = await tx.parcelCheckoutQuote.updateMany({
          where: { id: freshQuote.id, status: "ACTIVE", expiresAt: { gt: now } },
          data: { status: "CONVERTED", convertedAt: now }
        });
        if (changed.count !== 1) throw new Error("QUOTE_STATE_CHANGED");
        return created;
      }, { isolationLevel: "Serializable" });
    } catch {
      order = await db.parcelPurchaseOrder.findUnique({ where: { checkoutQuoteId: quote.id } });
      if (!order) return { outcome: "MANUAL_REVIEW" };
      if (order.accountId !== customer.accountId || order.provider !== adapter.provider) {
        return { outcome: "PROVIDER_MISMATCH", purchaseOrderId: order.id };
      }
    }
  }

  if (order.accountId !== customer.accountId) return { outcome: "QUOTE_NOT_FOUND" };
  if (order.status !== "CREATED" && order.status !== "PENDING") {
    return { outcome: "QUOTE_NOT_PAYABLE", purchaseOrderId: order.id };
  }

  const gatewayRequest = {
    idempotencyKey: order.idempotencyKey,
    internalOrderId: order.id,
    amountPaise: order.amountPaise,
    currency: "INR" as const,
    description: order.description ?? "Parcel information and document retrieval"
  };
  let gatewayResponse;
  try {
    gatewayResponse = await adapter.createOrder(gatewayRequest);
  } catch {
    return { outcome: "GATEWAY_UNAVAILABLE", purchaseOrderId: order.id };
  }
  if (!validateGatewayOrderResponse(adapter, gatewayRequest, gatewayResponse)) {
    return { outcome: "GATEWAY_RESPONSE_INVALID", purchaseOrderId: order.id };
  }

  try {
    await db.parcelPurchaseOrder.updateMany({
      where: {
        id: order.id,
        provider: adapter.provider,
        status: { in: ["CREATED", "PENDING"] },
        OR: [{ providerOrderId: null }, { providerOrderId: gatewayResponse.providerOrderId }]
      },
      data: { providerOrderId: gatewayResponse.providerOrderId, status: "PENDING" }
    });
  } catch {
    return { outcome: "MANUAL_REVIEW", purchaseOrderId: order.id };
  }
  const saved = await db.parcelPurchaseOrder.findUnique({ where: { id: order.id } });
  if (!saved || saved.providerOrderId !== gatewayResponse.providerOrderId) {
    return { outcome: "MANUAL_REVIEW", purchaseOrderId: order.id };
  }
  return {
    outcome: "GATEWAY_ORDER_READY",
    purchaseOrderId: saved.id,
    provider: saved.provider,
    providerOrderId: gatewayResponse.providerOrderId,
    amountPaise: saved.amountPaise,
    currency: "INR",
    ...(gatewayResponse.checkoutUrl ? { checkoutUrl: gatewayResponse.checkoutUrl } : {})
  };
}
