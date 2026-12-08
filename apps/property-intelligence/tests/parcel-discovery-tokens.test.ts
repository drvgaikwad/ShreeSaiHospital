import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { issueParcelDiscoveryTokens, resolveParcelDiscoveryToken } from "../lib/discovery/parcel-discovery-tokens";

test("discovery tokens are opaque, hashed at rest, and expire after 30 minutes", async () => {
  const rows: Array<{ tokenHash: string; parcelId: string; discoveryType: string; expiresAt: Date }> = [];
  const db = {
    parcelDiscoveryToken: {
      create: async ({ data }: { data: typeof rows[number] }) => { rows.push(data); return data; },
      findFirst: async ({ where }: { where: { tokenHash: string; expiresAt: { gt: Date }; redeemedAt: null } }) =>
        rows.find(row => row.tokenHash === where.tokenHash && row.expiresAt > where.expiresAt.gt) ?? null
    }
  };
  const now = new Date("2026-12-08T12:00:00.000Z");
  const tokens = await issueParcelDiscoveryTokens(db as never, [
    { parcelId: "parcel-secret-1", discoveryType: "PERSON" },
    { parcelId: "parcel-secret-1", discoveryType: "PERSON" },
    { parcelId: "parcel-secret-2", discoveryType: "PARCEL" }
  ], now);
  assert.equal(tokens.size, 2);
  const token = tokens.get("parcel-secret-1")!;
  assert.match(token, /^[0-9a-f-]{36}$/i);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].tokenHash, createHash("sha256").update(token).digest("hex"));
  assert.notEqual(rows[0].tokenHash, token);
  assert.equal(rows[0].expiresAt.getTime() - now.getTime(), 30 * 60 * 1000);
  const resolved = await resolveParcelDiscoveryToken(db as never, token, now);
  assert.deepEqual(resolved, { parcelId: "parcel-secret-1", discoveryType: "PERSON" });
  assert.equal(await resolveParcelDiscoveryToken(db as never, "not-a-token", now), null);
});
