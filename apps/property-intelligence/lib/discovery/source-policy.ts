import { SourceAccessMethod } from "@prisma/client";

export type SourceEligibility = {
  enabled: boolean;
  termsReviewed: boolean;
  accessMethod: SourceAccessMethod;
};

/**
 * Fail closed: a source cannot be queried or ingested until its access method
 * and terms/authorisation have been reviewed and an operator enables it.
 */
export function assertSourceEligible(source: SourceEligibility): void {
  if (!source.enabled || !source.termsReviewed) {
    throw new Error("Source is not approved for ingestion");
  }
  if (source.accessMethod === SourceAccessMethod.MANUAL_IMPORT) {
    // Manual imports must still be tied to a documented authorised source.
    return;
  }
}
