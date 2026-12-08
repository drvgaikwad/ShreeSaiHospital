export type ParcelGeometryVisibilityInput = {
  verificationStatus: string;
  sourceRegistry: {
    enabled: boolean;
    termsReviewed: boolean;
    recordCategory: string;
  };
};

/** Geometry is eligible for a map only while both its review and source approval remain valid. */
export function isParcelGeometryEligible(input: ParcelGeometryVisibilityInput): boolean {
  return input.verificationStatus === "VERIFIED"
    && input.sourceRegistry.enabled
    && input.sourceRegistry.termsReviewed
    && input.sourceRegistry.recordCategory === "PARCEL_GEOMETRY";
}
