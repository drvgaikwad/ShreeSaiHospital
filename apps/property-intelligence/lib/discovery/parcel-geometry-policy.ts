export type ParcelGeometryVisibilityInput = {
  verificationStatus: string;
  sourceRegistry: { enabled: boolean; termsReviewed: boolean; recordCategory: string };
  /** Must be derived server-side from an authenticated, paid/unlocked entitlement. */
  hasParcelEntitlement: boolean;
};

/**
 * Fail closed. Geometry is eligible for a customer map only when the feature
 * is verified, its source approval is still active, and the caller has a
 * server-verified entitlement for the exact parcel.
 */
export function isParcelGeometryEligible(input: ParcelGeometryVisibilityInput): boolean {
  return input.verificationStatus === "VERIFIED"
    && input.sourceRegistry.enabled
    && input.sourceRegistry.termsReviewed
    && input.sourceRegistry.recordCategory === "PARCEL_GEOMETRY"
    && input.hasParcelEntitlement === true;
}
