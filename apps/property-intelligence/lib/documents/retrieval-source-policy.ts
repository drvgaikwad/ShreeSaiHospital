import type { SourceAccessMethod } from "@prisma/client";

export type RetrievalSourcePolicyInput = {
  enabled: boolean;
  termsReviewed: boolean;
  registryAccessMethod: SourceAccessMethod;
  sourceStateCode: string | null;
  parcelStateCode: string;
  customerAuthorizationConfirmed: boolean;
  authorizationReference: string | null;
};

export type RetrievalSourcePolicyResult =
  | { allowed: true; initialStatus: "QUEUED" | "MANUAL_REVIEW" }
  | { allowed: false; reason: "SOURCE_DISABLED" | "SOURCE_TERMS_NOT_REVIEWED" | "ACCESS_METHOD_MISMATCH" | "STATE_SCOPE_MISMATCH" | "UNSUPPORTED_ACCESS_METHOD" | "CUSTOMER_AUTHORIZATION_REQUIRED" };

export function evaluateRetrievalSourcePolicy(input: RetrievalSourcePolicyInput): RetrievalSourcePolicyResult {
  if (!input.enabled) return { allowed: false, reason: "SOURCE_DISABLED" };
  if (!input.termsReviewed) return { allowed: false, reason: "SOURCE_TERMS_NOT_REVIEWED" };
  if (input.sourceStateCode && input.sourceStateCode !== input.parcelStateCode) {
    return { allowed: false, reason: "STATE_SCOPE_MISMATCH" };
  }
  const supported = new Set<SourceAccessMethod>([
    "OFFICIAL_API", "AUTHORISED_INTEGRATION", "PERMITTED_PORTAL", "CUSTOMER_AUTHORISATION"
  ]);
  if (!supported.has(input.registryAccessMethod)) return { allowed: false, reason: "UNSUPPORTED_ACCESS_METHOD" };
  if (input.registryAccessMethod === "CUSTOMER_AUTHORISATION"
      && (!input.customerAuthorizationConfirmed || !input.authorizationReference?.trim())) {
    return { allowed: false, reason: "CUSTOMER_AUTHORIZATION_REQUIRED" };
  }
  return {
    allowed: true,
    initialStatus: input.registryAccessMethod === "PERMITTED_PORTAL" ? "MANUAL_REVIEW" : "QUEUED"
  };
}
