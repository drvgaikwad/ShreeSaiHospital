import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";

const hashSessionToken = (token: string) =>
  createHash("sha256").update(token, "utf8").digest("hex");

export type AuthenticatedCustomer = {
  accountId: string;
  sessionId: string;
};

/**
 * Validate a bearer session token against its stored hash and current account
 * state. Call only from a server route after reading the HttpOnly session
 * cookie; never accept accountId from request JSON.
 */
export async function authenticateCustomerSession(
  db: PrismaClient,
  rawToken: string | null | undefined,
  now = new Date()
): Promise<AuthenticatedCustomer | null> {
  if (!rawToken || rawToken.length < 32 || rawToken.length > 256) return null;
  const session = await db.customerSession.findUnique({
    where: { tokenHash: hashSessionToken(rawToken) },
    select: {
      id: true,
      accountId: true,
      expiresAt: true,
      revokedAt: true,
      account: {
        select: {
          id: true,
          disabledAt: true,
          emailVerifiedAt: true,
          phoneVerifiedAt: true
        }
      }
    }
  });
  if (!session || session.revokedAt || session.expiresAt <= now) return null;
  if (session.account.disabledAt) return null;
  if (!session.account.emailVerifiedAt && !session.account.phoneVerifiedAt) return null;
  await db.customerSession.update({
    where: { id: session.id },
    data: { lastSeenAt: now }
  });
  return { accountId: session.accountId, sessionId: session.id };
}
