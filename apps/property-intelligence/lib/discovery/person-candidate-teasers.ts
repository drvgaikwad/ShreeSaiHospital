import { randomUUID } from "node:crypto";

export type PersonCandidateInput = {
  parcelId: string;
  villageName?: string | null;
  talukaName?: string | null;
  districtName?: string | null;
  stateName?: string | null;
};

/**
 * Return an unpaid, locality-only candidate teaser. Deliberately excludes all
 * parcel identifiers, source-record identifiers and person/party associations.
 */
export function buildPersonCandidateTeasers(input: PersonCandidateInput[], tokenByParcelId?: Map<string, string>) {
  const seen = new Set<string>();
  const unique = input.filter(item => {
    if (!item.parcelId || seen.has(item.parcelId)) return false;
    seen.add(item.parcelId);
    return true;
  });
  return unique.map((item, index) => ({
    recordId: tokenByParcelId?.get(item.parcelId) ?? randomUUID(),
    recordType: "Potential parcel candidate",
    teaser: true,
    candidateNumber: index + 1,
    parcel: {
      village: {
        name: item.villageName ?? undefined,
        taluka: {
          name: item.talukaName ?? undefined,
          district: {
            name: item.districtName ?? undefined,
            state: { name: item.stateName ?? undefined }
          }
        }
      }
    }
  }));
}
