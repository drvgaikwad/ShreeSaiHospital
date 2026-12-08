import test from "node:test";
import assert from "node:assert/strict";
import { isParcelGeometryEligible } from "../lib/discovery/parcel-geometry-policy";

const approved = {
  verificationStatus: "VERIFIED",
  sourceRegistry: { enabled: true, termsReviewed: true, recordCategory: "PARCEL_GEOMETRY" },
  hasParcelEntitlement: true
};

test("verified geometry from an approved source is eligible only with a parcel entitlement", () => {
  assert.equal(isParcelGeometryEligible(approved), true);
  assert.equal(isParcelGeometryEligible({ ...approved, hasParcelEntitlement: false }), false);
});

test("missing entitlement fails closed", () => {
  const { hasParcelEntitlement: _ignored, ...withoutEntitlement } = approved;
  assert.equal(isParcelGeometryEligible(withoutEntitlement as typeof approved), false);
});

test("unreviewed, disabled, unreviewed-source and wrong-category geometry fail closed", () => {
  assert.equal(isParcelGeometryEligible({ ...approved, verificationStatus: "UNREVIEWED" }), false);
  assert.equal(isParcelGeometryEligible({ ...approved, sourceRegistry: { ...approved.sourceRegistry, enabled: false } }), false);
  assert.equal(isParcelGeometryEligible({ ...approved, sourceRegistry: { ...approved.sourceRegistry, termsReviewed: false } }), false);
  assert.equal(isParcelGeometryEligible({ ...approved, sourceRegistry: { ...approved.sourceRegistry, recordCategory: "REVENUE_RECORD" } }), false);
});
