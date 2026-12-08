import { createHash } from "node:crypto";

export const MAX_IMPORT_RECORDS = 500;
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export type ImportParty = {
  name: string;
  nameVariants?: Array<{ name: string; language: string }>;
  role: "RECORDED_HOLDER" | "CO_HOLDER" | "PURCHASER" | "SELLER" | "APPLICANT" | "MORTGAGOR" | "MORTGAGEE" | "TENANT" | "OTHER";
  roleAsRecorded?: string;
};

export type NormalizedImportRecord = {
  externalRecordKey: string;
  recordType: string;
  stateCode: string;
  district: string;
  taluka: string;
  village: string;
  surveyNumber?: string;
  subDivision?: string;
  ulpin?: string;
  sourcePublishedAt?: string;
  sourceDocumentReference?: string;
  registration?: { indexType?: string; registrationNumber?: string; documentNumber?: string; registrationYear?: number; subRegistrarOffice?: string; instrumentType?: string; executionDate?: string; registrationDate?: string; considerationAmount?: number; marketValue?: number; documentAvailability?: string; documentAccessReference?: string };
  parties: ImportParty[];
};

export type ImportBatch = {
  sourceRegistryId: string;
  accessMethod: "OFFICIAL_API" | "AUTHORISED_INTEGRATION" | "PERMITTED_PORTAL" | "CUSTOMER_AUTHORISATION" | "CUSTOMER_UPLOAD" | "MANUAL_IMPORT";
  authorizationReference?: string;
  retrievedAt: string;
  records: NormalizedImportRecord[];
};

const text = (value: unknown, max: number): string => {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
};
const methods = new Set<ImportBatch["accessMethod"]>([
  "OFFICIAL_API", "AUTHORISED_INTEGRATION", "PERMITTED_PORTAL",
  "CUSTOMER_AUTHORISATION", "CUSTOMER_UPLOAD", "MANUAL_IMPORT"
]);
const roles = new Set<ImportParty["role"]>([
  "RECORDED_HOLDER", "CO_HOLDER", "PURCHASER", "SELLER", "APPLICANT",
  "MORTGAGOR", "MORTGAGEE", "TENANT", "OTHER"
]);

/**
 * Validates a bounded, already-normalised import payload. It does not approve
 * the source, fetch URLs, write to the database, or prove a party's identity.
 * Callers must separately verify SourceRegistry approval before persistence.
 */
export function validateImportBatch(input: unknown): ImportBatch {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Import batch must be a JSON object.");
  const raw = input as Record<string, unknown>;
  const sourceRegistryId = text(raw.sourceRegistryId, 100);
  const accessMethod = text(raw.accessMethod, 40) as ImportBatch["accessMethod"];
  const authorizationReference = text(raw.authorizationReference, 500);
  const retrievedAt = text(raw.retrievedAt, 40);
  if (!sourceRegistryId) throw new Error("sourceRegistryId is required.");
  if (!methods.has(accessMethod)) throw new Error("Unsupported accessMethod.");
  if ((accessMethod === "CUSTOMER_UPLOAD" || accessMethod === "CUSTOMER_AUTHORISATION") && !authorizationReference) {
    throw new Error("Customer uploads and customer-authorised retrieval require an authorisation reference.");
  }
  if (!retrievedAt || Number.isNaN(Date.parse(retrievedAt))) throw new Error("retrievedAt must be a valid ISO date.");
  if (!Array.isArray(raw.records) || raw.records.length < 1 || raw.records.length > MAX_IMPORT_RECORDS) {
    throw new Error(`records must contain between 1 and ${MAX_IMPORT_RECORDS} items.`);
  }

  const seen = new Set<string>();
  const records = raw.records.map((item, index): NormalizedImportRecord => {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new Error(`Record ${index + 1} must be an object.`);
    const row = item as Record<string, unknown>;
    const externalRecordKey = text(row.externalRecordKey, 180);
    const recordType = text(row.recordType, 80);
    const stateCode = text(row.stateCode, 10).toUpperCase();
    const district = text(row.district, 120);
    const taluka = text(row.taluka, 120);
    const village = text(row.village, 160);
    const surveyNumber = text(row.surveyNumber, 100);
    const ulpin = text(row.ulpin, 40);
    if (ulpin && !surveyNumber) throw new Error(`Record ${index + 1} requires surveyNumber when ULPIN is supplied.`);
    if (!externalRecordKey || !recordType || !stateCode || !district || !taluka || !village) {
      throw new Error(`Record ${index + 1} requires externalRecordKey, recordType, stateCode, district, taluka and village.`);
    }
    if (seen.has(externalRecordKey)) throw new Error(`Duplicate externalRecordKey in batch: ${externalRecordKey}`);
    seen.add(externalRecordKey);
    const partiesRaw = row.parties === undefined ? [] : row.parties;
    if (!Array.isArray(partiesRaw) || partiesRaw.length > 100) throw new Error(`Record ${index + 1} has an invalid parties list.`);
    const parties = partiesRaw.map((party, partyIndex): ImportParty => {
      if (!party || typeof party !== "object" || Array.isArray(party)) throw new Error(`Record ${index + 1}, party ${partyIndex + 1} is invalid.`);
      const p = party as Record<string, unknown>;
      const name = text(p.name, 180);
      const role = text(p.role, 40) as ImportParty["role"];
      if (!name || !roles.has(role)) throw new Error(`Record ${index + 1}, party ${partyIndex + 1} requires a name and supported role.`);
      const variantsRaw = p.nameVariants === undefined ? [] : p.nameVariants;
      if (!Array.isArray(variantsRaw) || variantsRaw.length > 10) throw new Error("Party nameVariants must contain at most 10 entries.");
      const nameVariants = variantsRaw.map((variant) => {
        if (!variant || typeof variant !== "object" || Array.isArray(variant)) throw new Error("Invalid party name variant.");
        const v = variant as Record<string, unknown>;
        const variantName = text(v.name, 180);
        const language = text(v.language, 16).toLowerCase();
        if (!variantName || !language) throw new Error("Each name variant requires a name and language code.");
        return { name: variantName, language };
      });
      return {
        name, role,
        ...(nameVariants.length ? { nameVariants } : {}),
        ...(text(p.roleAsRecorded, 120) ? { roleAsRecorded: text(p.roleAsRecorded, 120) } : {})
      };
    });
    const sourcePublishedAt = text(row.sourcePublishedAt, 40);
    let registration: NormalizedImportRecord["registration"];
    if (row.registration !== undefined) {
      if (!row.registration || typeof row.registration !== "object" || Array.isArray(row.registration)) throw new Error("Record " + (index + 1) + " registration must be an object.");
      const reg = row.registration as Record<string, unknown>;
      const dateField = (key: string) => { const value = text(reg[key], 40); if (value && Number.isNaN(Date.parse(value))) throw new Error("Record " + (index + 1) + " has invalid registration " + key + "."); return value || undefined; };
      const numericField = (key: string) => { const value = reg[key]; if (value === undefined || value === null || value === "") return undefined; if (typeof value !== "number" || !Number.isFinite(value) || value < 0) throw new Error("Record " + (index + 1) + " registration " + key + " must be a non-negative number."); return value; };
      const registrationYear = reg.registrationYear === undefined ? undefined : Number(reg.registrationYear);
      if (registrationYear !== undefined && (!Number.isInteger(registrationYear) || registrationYear < 1800 || registrationYear > 2200)) throw new Error("Record " + (index + 1) + " has an invalid registrationYear.");
      registration = {
        ...(text(reg.indexType, 40) ? { indexType: text(reg.indexType, 40) } : {}),
        ...(text(reg.registrationNumber, 120) ? { registrationNumber: text(reg.registrationNumber, 120) } : {}),
        ...(text(reg.documentNumber, 120) ? { documentNumber: text(reg.documentNumber, 120) } : {}),
        ...(registrationYear ? { registrationYear } : {}),
        ...(text(reg.subRegistrarOffice, 180) ? { subRegistrarOffice: text(reg.subRegistrarOffice, 180) } : {}),
        ...(text(reg.instrumentType, 120) ? { instrumentType: text(reg.instrumentType, 120) } : {}),
        ...(dateField("executionDate") ? { executionDate: dateField("executionDate") } : {}),
        ...(dateField("registrationDate") ? { registrationDate: dateField("registrationDate") } : {}),
        ...(numericField("considerationAmount") !== undefined ? { considerationAmount: numericField("considerationAmount") } : {}),
        ...(numericField("marketValue") !== undefined ? { marketValue: numericField("marketValue") } : {}),
        ...(text(reg.documentAvailability, 60) ? { documentAvailability: text(reg.documentAvailability, 60) } : {}),
        ...(text(reg.documentAccessReference, 500) ? { documentAccessReference: text(reg.documentAccessReference, 500) } : {})
      };
    }
    if (registration && !/index.?ii|registration|sale.?deed|conveyance|gift.?deed|mortgage|lease/i.test(recordType) && !registration.indexType) throw new Error("Record " + (index + 1) + " registration metadata requires a registration recordType or indexType.");
    if (sourcePublishedAt && Number.isNaN(Date.parse(sourcePublishedAt))) throw new Error(`Record ${index + 1} has an invalid sourcePublishedAt date.`);
    return {
      externalRecordKey, recordType, stateCode, district, taluka, village,
      ...(surveyNumber ? { surveyNumber } : {}),
      ...(ulpin ? { ulpin } : {}),
      ...(text(row.subDivision, 100) ? { subDivision: text(row.subDivision, 100) } : {}),
      ...(sourcePublishedAt ? { sourcePublishedAt } : {}),
      ...(text(row.sourceDocumentReference, 500) ? { sourceDocumentReference: text(row.sourceDocumentReference, 500) } : {}),
      ...(registration ? { registration } : {}),
      parties
    };
  });

  return {
    sourceRegistryId, accessMethod,
    ...(authorizationReference ? { authorizationReference } : {}),
    retrievedAt: new Date(retrievedAt).toISOString(),
    records
  };
}

export function hashImportRecord(record: NormalizedImportRecord): string {
  return createHash("sha256").update(JSON.stringify(record), "utf8").digest("hex");
}
