import test from "node:test";
import assert from "node:assert/strict";
import { evaluateRetrievalSourcePolicy } from "../lib/documents/retrieval-source-policy";

const base = {
  enabled: true,
  termsReviewed: true,
  registryAccessMethod: "OFFICIAL_API" as const,
  sourceStateCode: "MH",
  parcelStateCode: "MH",
  customerAuthorizationConfirmed: false,
  authorizationReference: null
};

test("approved official API source can be queued within its state scope", () => {
  assert.deepEqual(evaluateRetrievalSourcePolicy(base), { allowed: true, initialStatus: "QUEUED" });
});

test("disabled or unreviewed sources are denied", () => {
  assert.deepEqual(evaluateRetrievalSourcePolicy({ ...base, enabled: false }), {
    allowed: false, reason: "SOURCE_DISABLED"
  });
  assert.deepEqual(evaluateRetrievalSourcePolicy({ ...base, termsReviewed: false }), {
    allowed: false, reason: "SOURCE_TERMS_NOT_REVIEWED"
  });
});

test("state-specific source cannot retrieve another state's parcel", () => {
  assert.deepEqual(evaluateRetrievalSourcePolicy({ ...base, parcelStateCode: "GJ" }), {
    allowed: false, reason: "STATE_SCOPE_MISMATCH"
  });
});

test("customer-authorised source requires explicit confirmation and an authority reference", () => {
  const customerSource = { ...base, registryAccessMethod: "CUSTOMER_AUTHORISATION" as const };
  assert.deepEqual(evaluateRetrievalSourcePolicy(customerSource), {
    allowed: false, reason: "CUSTOMER_AUTHORIZATION_REQUIRED"
  });
  assert.deepEqual(evaluateRetrievalSourcePolicy({
    ...customerSource, customerAuthorizationConfirmed: true, authorizationReference: "consent-2026-001"
  }), { allowed: true, initialStatus: "QUEUED" });
});

test("permitted public portal work is routed to manual operator review", () => {
  assert.deepEqual(evaluateRetrievalSourcePolicy({
    ...base, registryAccessMethod: "PERMITTED_PORTAL"
  }), { allowed: true, initialStatus: "MANUAL_REVIEW" });
});

test("customer uploads and manual imports are not retrieval connectors", () => {
  assert.deepEqual(evaluateRetrievalSourcePolicy({
    ...base, registryAccessMethod: "CUSTOMER_UPLOAD"
  }), { allowed: false, reason: "UNSUPPORTED_ACCESS_METHOD" });
  assert.deepEqual(evaluateRetrievalSourcePolicy({
    ...base, registryAccessMethod: "MANUAL_IMPORT"
  }), { allowed: false, reason: "UNSUPPORTED_ACCESS_METHOD" });
});
