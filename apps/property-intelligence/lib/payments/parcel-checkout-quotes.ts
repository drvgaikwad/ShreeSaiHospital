import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { authenticateCustomerSession } from "@/lib/auth/customer-session";
import { resolveParcelDiscoveryToken } from "@/lib/discovery/parcel-discovery-tokens";
import { getParcelUnlockPrice } from "./parcel-pricing";

const hashToken = (token: string) => createHash("sha256").update(token, "utf8").digest("hex");
const QUOTE_TTL_MS = 10 * 60 * 1000;

export type ParcelQuoteResult =
  | { outcome: "QUOTE_CREATED" | "QUOTE_REUSED"; quoteId: string; amountPaise: number; currency: "INR"; priceVersion: string; expiresAt: Date }
  | { outcome: "AUTHENTICATION_REQUIRED" | "PRICING_NOT_CONFIGURED" | "INVALID_REQUEST" | "INVALID_OR_EXPIRED_TEASER" | "ALREADY_UNLOCKED" | "PENDING_PURCHASE_EXISTS" | "PRIOR_ENTITLEMENT_REQUIRES_REVIEW" | "TEASER_ALREADY_QUOTED" | "IDEMPOTENCY_CONFLICT" | "MANUAL_REVIEW" };

/**
 * Creates a priced quote only. This does not create a gateway order, charge
 * money, or grant entitlement. The session token must come from an HttpOnly
 * cookie; price is read only from server configuration.
 */
export async function createParcelCheckoutQuote(
  db: PrismaClient,
  input: {
    sessionToken: string | null;
    teaserToken: string;
    idempotencyKey: string;
  },
  config: { amountPaise?: string; priceVersion?: string },
  now = new Date()
): Promise<ParcelQuoteResult> {
  if (!input.teaserToken || input.teaserToken.length > 64
      || !/^[A-Za-z0-9_-]{16,128}$/.test(input.idempotencyKey)) {
    return { outcome: "INVALID_REQUEST" };
  }
  const customer = await authenticateCustomerSession(db, input.sessionToken, now);
  if (!customer) return { outcome: "AUTHENTICATION_REQUIRED" };

  const price = getParcelUnlockPrice({ amountPaise: config.amountPaise, version: config.priceVersion });
  if (!price) return { outcome: "PRICING_NOT_CONFIGURED" };

  const tokenHash = hashToken(input.teaserToken);
  const existingByKey = await db.parcelCheckoutQuote.findUnique({
    where: { idempotencyKey: input.idempotencyKey }
  });
  if (existingByKey) {
    if (existingByKey.accountId !== customer.accountId || existingByKey.discoveryTokenHash !== tokenHash) {
      return { outcome: "IDEMPOTENCY_CONFLICT" };
    }
    if (existingByKey.status !== "ACTIVE" || existingByKey.expiresAt <= now
        || existingByKey.amountPaise !== price.amountPaise
        || existingByKey.priceVersion !== price.version) {
      return { outcome: "MANUAL_REVIEW" };
    }
    return {
      outcome: "QUOTE_REUSED",
      quoteId: existingByKey.id,
      amountPaise: existingByKey.amountPaise,
      currency: "INR",
      priceVersion: existingByKey.priceVersion,
      expiresAt: existingByKey.expiresAt
    };
  }

  const resolved = await resolveParcelDiscoveryToken(db, input.teaserToken, now);
  if (!resolved) return { outcome: "INVALID_OR_EXPIRED_TEASER" };

  const entitlement = await db.parcelEntitlement.findUnique({
    where: { accountId_parcelId: { accountId: customer.accountId, parcelId: resolved.parcelId } }
  });
  if (entitlement?.status === "ACTIVE" && (!entitlement.expiresAt || entitlement.expiresAt > now)) {
    return { outcome: "ALREADY_UNLOCKED" };
  }
  if (entitlement) return { outcome: "PRIOR_ENTITLEMENT_REQUIRES_REVIEW" };

  const pendingPurchase = await db.parcelPurchaseOrder.findFirst({
    where: {
      accountId: customer.accountId,
      parcelId: resolved.parcelId,
      status: { in: ["CREATED", "PENDING"] }
    },
    select: { id: true }
  });
  if (pendingPurchase) return { outcome: "PENDING_PURCHASE_EXISTS" };

  await db.parcelCheckoutQuote.updateMany({
    where: { accountId: customer.accountId, parcelId: resolved.parcelId, status: "ACTIVE", expiresAt: { lte: now } },
    data: { status: "EXPIRED" }
  });
  const activeParcelQuote = await db.parcelCheckoutQuote.findFirst({
    where: { accountId: customer.accountId, parcelId: resolved.parcelId, status: "ACTIVE", expiresAt: { gt: now } }
  });
  if (activeParcelQuote) {
    return {
      outcome: "QUOTE_REUSED",
      quoteId: activeParcelQuote.id,
      amountPaise: activeParcelQuote.amountPaise,
      currency: "INR",
      priceVersion: activeParcelQuote.priceVersion,
      expiresAt: activeParcelQuote.expiresAt
    };
  }

  const priorQuote = await db.parcelCheckoutQuote.findUnique({ where: { discoveryTokenHash: tokenHash } });
  if (priorQuote) return { outcome: "TEASER_ALREADY_QUOTED" };

  const expiresAt = new Date(now.getTime() + QUOTE_TTL_MS);
  try {
    const quote = await db.parcelCheckoutQuote.create({
      data: {
        accountId: customer.accountId,
        parcelId: resolved.parcelId,
        discoveryTokenHash: tokenHash,
        idempotencyKey: input.idempotencyKey,
        amountPaise: price.amountPaise,
        currency: price.currency,
        priceVersion: price.version,
        expiresAt
      }
    });
    return {
      outcome: "QUOTE_CREATED",
      quoteId: quote.id,
      amountPaise: quote.amountPaise,
      currency: "INR",
      priceVersion: quote.priceVersion,
      expiresAt: quote.expiresAt
    };
  } catch {
    const raced = await db.parcelCheckoutQuote.findUnique({ where: { idempotencyKey: input.idempotencyKey } }).catch(() => null);
    if (raced && raced.accountId === customer.accountId && raced.discoveryTokenHash === tokenHash
        && raced.status === "ACTIVE" && raced.expiresAt > now) {
      return {
        outcome: "QUOTE_REUSED",
        quoteId: raced.id,
        amountPaise: raced.amountPaise,
        currency: "INR",
        priceVersion: raced.priceVersion,
        expiresAt: raced.expiresAt
      };
    }
    return { outcome: "MANUAL_REVIEW" };
  }
}
