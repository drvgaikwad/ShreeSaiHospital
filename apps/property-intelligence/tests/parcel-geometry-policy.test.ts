import test from "node:test";
import assert from "node:assert/strict";
import { isParcelGeometryEligible } from "../lib/discovery/parcel-geometry-policy";

const approved = { verificationStatus: "VERIFIED", sourceRegistry: { enabled: true, termsReviewed: true, recordCategory: "PARCEL_GEOMETRY" } };

test("verified geometry from an enabled and reviewed geometry source is eligible", () => {
  assert.equal(isParcelGeometryEligible(approved), true);
});

test("unreviewed, disabled, unreviewed-source and wrong-category geometry fail closed", () => {
  assert.equal(isParcelGeometryEligible({ ...approved, verificationStatus: "UNREVIEWED" }), false);
  assert.equal(isParcelGeometryEligible({ ...approved, sourceRegistry: { ...approved.sourceRegistry, enabled: false } }), false);
  assert.equal(isParcelGeometryEligible({ ...approved, sourceRegistry: { ...approved.sourceRegistry, termsReviewed: false } }), false);
  assert.equal(isParcelGeometryEligible({ ...approved, sourceRegistry: { ...approved.sourceRegistry, recordCategory: "REVENUE_RECORD" } }), false);
});
