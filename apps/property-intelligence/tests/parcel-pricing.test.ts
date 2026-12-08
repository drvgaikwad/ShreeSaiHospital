import test from "node:test";
import assert from "node:assert/strict";
import { getParcelUnlockPrice } from "../lib/payments/parcel-pricing";

test("parcel pricing stays disabled without explicit server configuration", () => {
  assert.equal(getParcelUnlockPrice({}), null);
  assert.equal(getParcelUnlockPrice({ amountPaise: "70000" }), null);
  assert.equal(getParcelUnlockPrice({ amountPaise: "70000", version: "v1" })?.amountPaise, 70000);
});

test("parcel price validates integer paise and version", () => {
  for (const amountPaise of ["0", "-1", "1.5", "abc", "100000001", "9007199254740992"]) {
    assert.equal(getParcelUnlockPrice({ amountPaise, version: "v1" }), null, amountPaise);
  }
  assert.equal(getParcelUnlockPrice({ amountPaise: "70000", version: "release 1" }), null);
  assert.deepEqual(getParcelUnlockPrice({ amountPaise: "70000", version: "2026-12-v1" }), {
    amountPaise: 70000, currency: "INR", version: "2026-12-v1"
  });
});
