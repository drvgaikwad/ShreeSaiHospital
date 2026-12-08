import { createHash, randomUUID } from "node:crypto";
import type { PrismaClient } from "@prisma/client";

export type DiscoveryType = "PERSON" | "PARCEL";
const TOKEN_TTL_MS = 30 * 60 * 1000;

const hashToken = (token: string) =>
  createHash("sha256").update(token, "utf8").digest("hex");

/**
 * Persist opaque, short-lived teaser references. Raw values are returned to
 * the caller once; only SHA-256 hashes and internal parcel IDs are stored.
 */
export async function issueParcelDiscoveryTokens(
  db: PrismaClient,
  items: Array<{ parcelId: string; discoveryType: DiscoveryType }>,
  now = new Date()
): Promise<Map<string, string>> {
  const unique = new Map<string, DiscoveryType>();
  for (const item of items) {
    if (item.parcelId && !unique.has(item.parcelId)) unique.set(item.parcelId, item.discoveryType);
  }
  const expiresAt = new Date(now.getTime() + TOKEN_TTL_MS);
  const result = new Map<string, string>();
  for (const [parcelId, discoveryType] of unique) {
    const token = randomUUID();
    await db.parcelDiscoveryToken.create({
      data: { tokenHash: hashToken(token), parcelId, discoveryType, expiresAt }
    });
    result.set(parcelId, token);
  }
  return result;
}

/** Resolve only a live token; callers must still authenticate the customer
 * and check payment/entitlement before returning any parcel or source data. */
export async function resolveParcelDiscoveryToken(
  db: PrismaClient,
  token: string,
  now = new Date()
): Promise<{ parcelId: string; discoveryType: DiscoveryType } | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token)) return null;
  const row = await db.parcelDiscoveryToken.findFirst({
    where: { tokenHash: hashToken(token), expiresAt: { gt: now }, redeemedAt: null },
    select: { parcelId: true, discoveryType: true }
  });
  if (!row || (row.discoveryType !== "PERSON" && row.discoveryType !== "PARCEL")) return null;
  return { parcelId: row.parcelId, discoveryType: row.discoveryType };
}
