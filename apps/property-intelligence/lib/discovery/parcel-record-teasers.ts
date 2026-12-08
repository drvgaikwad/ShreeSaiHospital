import { randomUUID } from "node:crypto";

export type ParcelRecordTeaserInput = {
  parcelId: string;
  villageName?: string | null;
  talukaName?: string | null;
  districtName?: string | null;
  stateName?: string | null;
  indexedRecordCount: number;
};

/** Public pre-purchase parcel response: locality and availability only. */
export function buildParcelRecordTeasers(input: ParcelRecordTeaserInput[], tokenByParcelId?: Map<string, string>) {
  const grouped = new Map<string, ParcelRecordTeaserInput>();
  for (const item of input) {
    if (!item.parcelId) continue;
    const existing = grouped.get(item.parcelId);
    if (existing) {
      existing.indexedRecordCount += item.indexedRecordCount;
    } else {
      grouped.set(item.parcelId, { ...item });
    }
  }
  return Array.from(grouped.values()).map((item, index) => ({
    recordId: tokenByParcelId?.get(item.parcelId) ?? randomUUID(),
    recordType: "Parcel record preview",
    teaser: true,
    candidateNumber: index + 1,
    indexedRecordCount: item.indexedRecordCount,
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
