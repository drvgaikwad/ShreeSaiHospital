import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { authenticateCustomerSession } from "../lib/auth/customer-session";

test("customer session requires valid, unexpired, non-revoked session and verified active account", async () => {
  const token = "a".repeat(48);
  const now = new Date("2026-12-08T12:00:00.000Z");
  const session = {
    id: "session-1",
    accountId: "account-1",
    expiresAt: new Date("2026-12-08T13:00:00.000Z") as Date,
    revokedAt: null as Date | null,
    account: {
      id: "account-1",
      disabledAt: null,
      emailVerifiedAt: new Date("2026-12-01T00:00:00.000Z") as Date | null,
      phoneVerifiedAt: null as Date | null
    }
  };
  let lastSeen: Date | null = null;
  const db = {
    customerSession: {
      findUnique: async ({ where }: { where: { tokenHash: string } }) =>
        where.tokenHash === createHash("sha256").update(token).digest("hex") ? session : null,
      update: async ({ data }: { data: { lastSeenAt: Date } }) => { lastSeen = data.lastSeenAt; }
    }
  };
  const result = await authenticateCustomerSession(db as never, token, now);
  assert.deepEqual(result, { accountId: "account-1", sessionId: "session-1" });
  assert.equal(lastSeen, now);
  assert.equal(await authenticateCustomerSession(db as never, "short", now), null);

  session.revokedAt = now;
  assert.equal(await authenticateCustomerSession(db as never, token, now), null);
  session.revokedAt = null;
  session.expiresAt = now;
  assert.equal(await authenticateCustomerSession(db as never, token, now), null);
  session.expiresAt = new Date("2026-12-08T13:00:00.000Z");
  session.account.emailVerifiedAt = null;
  assert.equal(await authenticateCustomerSession(db as never, token, now), null);
  session.account.phoneVerifiedAt = now;
  assert.notEqual(await authenticateCustomerSession(db as never, token, now), null);
});
