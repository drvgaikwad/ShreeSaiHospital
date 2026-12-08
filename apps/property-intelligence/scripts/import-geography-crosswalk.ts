import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { SourceAccessMethod } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { assertSourceEligible } from "../lib/discovery/source-policy";

type EntityType = "STATE" | "DISTRICT" | "TALUKA" | "VILLAGE";
type Decision = "APPROVED_MATCH" | "UNRESOLVED";
type Row = { entityType: EntityType; code: string; decision: Decision; targetId?: string; matchMethod?: string; reviewedBy: string; reviewNote?: string };
type Input = {
  _templateOnly?: boolean;
  sourceSystem: "MH_EPCIS" | "MH_EFERFAR" | "CENSUS_2011";
  sourceRegistryId: string;
  accessMethod: SourceAccessMethod;
  authorizationReference?: string;
  retrievedAt: string;
  stateCode: string;
  districtCode: string;
  rows: Row[];
};
const MAX_BYTES = 10 * 1024 * 1024;
const allowedMethods = new Set(["EXACT_CODE_AND_PARENT", "EXACT_NAME_AND_PARENT", "MANUAL_DOCUMENT_REVIEW", "OFFICIAL_CROSSWALK"]);
const required = (value: unknown, label: string, max=180) => {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) throw new Error(label + " is required.");
  return value.trim();
};
async function resolveTarget(tx: any, row: Row) {
  if (row.decision === "UNRESOLVED") {
    if (row.targetId) throw new Error("Unresolved rows cannot contain targetId.");
    return { stateId: null, districtId: null, talukaId: null, villageId: null };
  }
  const targetId = required(row.targetId, "targetId", 100);
  if (!allowedMethods.has(row.matchMethod ?? "")) throw new Error("Approved matches require a supported matchMethod.");
  if (row.entityType === "STATE") {
    const item = await tx.state.findUnique({ where: { id: targetId }, select: { id: true, code: true } });
    if (!item) throw new Error("Approved state target does not exist.");
    return { stateId: item.id, districtId: null, talukaId: null, villageId: null };
  }
  if (row.entityType === "DISTRICT") {
    const item = await tx.district.findUnique({ where: { id: targetId }, select: { id: true, stateId: true, code: true } });
    if (!item) throw new Error("Approved district target does not exist.");
    return { stateId: item.stateId, districtId: item.id, talukaId: null, villageId: null };
  }
  if (row.entityType === "TALUKA") {
    const item = await tx.taluka.findUnique({ where: { id: targetId }, select: { id: true, districtId: true, district: { select: { stateId: true } } } });
    if (!item) throw new Error("Approved taluka target does not exist.");
    return { stateId: item.district.stateId, districtId: item.districtId, talukaId: item.id, villageId: null };
  }
  const item = await tx.village.findUnique({ where: { id: targetId }, select: { id: true, talukaId: true, taluka: { select: { districtId: true, district: { select: { stateId: true } } } } } });
  if (!item) throw new Error("Approved village target does not exist.");
  return { stateId: item.taluka.district.stateId, districtId: item.taluka.districtId, talukaId: item.talukaId, villageId: item.id };
}
async function main() {
  const path = process.argv[2], operator = process.env.IMPORT_OPERATOR_ID?.trim();
  if (!path || !operator) throw new Error("Usage: npm run db:import-geography-crosswalk -- file.json (with IMPORT_OPERATOR_ID set).");
  const bytes = await readFile(path);
  if (bytes.byteLength > MAX_BYTES) throw new Error("Crosswalk file exceeds 10 MiB.");
  const input = JSON.parse(bytes.toString("utf8")) as Input;
  if (input._templateOnly) throw new Error("Template files cannot be imported.");
  if (!["MH_EPCIS", "MH_EFERFAR", "CENSUS_2011"].includes(input.sourceSystem)) throw new Error("Unsupported sourceSystem.");
  required(input.sourceRegistryId, "sourceRegistryId", 100);
  required(input.stateCode, "stateCode", 10);
  required(input.districtCode, "districtCode", 30);
  const retrievedAt = new Date(input.retrievedAt);
  if (Number.isNaN(retrievedAt.getTime())) throw new Error("retrievedAt must be a valid ISO date.");
  if (!Array.isArray(input.rows) || !input.rows.length || input.rows.length > 50000) throw new Error("rows must contain 1–50,000 records.");
  if ((input.accessMethod === "CUSTOMER_UPLOAD" || input.accessMethod === "CUSTOMER_AUTHORISATION") && !input.authorizationReference) throw new Error("Customer crosswalks require authorizationReference.");
  const seen = new Set<string>();
  for (const [index, row] of input.rows.entries()) {
    if (!["STATE", "DISTRICT", "TALUKA", "VILLAGE"].includes(row.entityType)) throw new Error("Invalid entityType at row " + index + ".");
    required(row.code, "row " + index + " code", 50);
    required(row.reviewedBy, "row " + index + " reviewedBy", 160);
    if (!["APPROVED_MATCH", "UNRESOLVED"].includes(row.decision)) throw new Error("Invalid decision at row " + index + ".");
    if (row.decision === "APPROVED_MATCH" && (!row.targetId || !row.matchMethod)) throw new Error("Approved rows require targetId and matchMethod.");
    if (row.decision === "UNRESOLVED" && row.targetId) throw new Error("Unresolved rows must not have targetId.");
    const key = row.entityType + ":" + row.code;
    if (seen.has(key)) throw new Error("Duplicate source code in file: " + key);
    seen.add(key);
  }
  const registry = await prisma.sourceRegistry.findUnique({ where: { id: input.sourceRegistryId } });
  if (!registry) throw new Error("Crosswalk source registry entry not found.");
  assertSourceEligible(registry);
  if (registry.recordCategory !== "GEOGRAPHY_CROSSWALK") throw new Error("Source category must be GEOGRAPHY_CROSSWALK.");
  if (registry.accessMethod !== input.accessMethod) throw new Error("Access method does not match approved registry.");
  const payloadHash = createHash("sha256").update(bytes).digest("hex");
  const result = await prisma.$transaction(async tx => {
    const batch = await tx.geographyImportBatch.create({ data: {
      sourceRegistryId: registry.id, accessMethod: input.accessMethod, authorizationReference: input.authorizationReference,
      importedBy: operator, payloadHash, stateCode: input.stateCode, districtCode: input.districtCode,
      retrievedAt, recordCount: input.rows.length
    }});
    let approved = 0, unresolved = 0;
    for (const row of input.rows) {
      const parent = await resolveTarget(tx, row);
      if (row.decision === "APPROVED_MATCH") {
        const actualStateCode = await tx.state.findUnique({ where: { id: parent.stateId! }, select: { code: true } });
        if (actualStateCode?.code !== input.stateCode) throw new Error("Mapped target belongs to a different state than the crosswalk batch.");
        const actualDistrict = parent.districtId ? await tx.district.findUnique({ where: { id: parent.districtId }, select: { code: true } }) : null;
        if (actualDistrict && actualDistrict.code !== input.districtCode) throw new Error("Mapped target belongs to a different district than the crosswalk batch.");
        approved++;
      } else unresolved++;
      await tx.geographyExternalCode.upsert({
        where: { sourceSystem_entityType_code: { sourceSystem: input.sourceSystem, entityType: row.entityType, code: row.code } },
        create: {
          sourceSystem: input.sourceSystem, entityType: row.entityType, code: row.code,
          sourceRegistryId: registry.id, sourceBatchId: batch.id, ...parent,
          mappingStatus: row.decision, matchMethod: row.matchMethod ?? null,
          reviewedBy: row.reviewedBy, reviewNote: row.reviewNote ?? null, retrievedAt
        },
        update: {
          sourceRegistryId: registry.id, sourceBatchId: batch.id, ...parent,
          mappingStatus: row.decision, matchMethod: row.matchMethod ?? null,
          reviewedBy: row.reviewedBy, reviewNote: row.reviewNote ?? null, retrievedAt
        }
      });
    }
    await tx.importAuditEvent.create({ data: {
      importBatchId: batch.id, action: "GEOGRAPHY_CROSSWALK_IMPORTED",
      detail: "Imported " + input.rows.length + " codes; " + approved + " approved matches; " + unresolved + " unresolved."
    }});
    return { batchId: batch.id, sourceSystem: input.sourceSystem, importedCount: input.rows.length, approvedMatches: approved, unresolved };
  }, { maxWait: 10000, timeout: 180000 });
  process.stdout.write(JSON.stringify({ ok: true, ...result }) + "\n");
}
main().catch((error: unknown) => {
  process.stderr.write("Geography crosswalk import failed: " + (error instanceof Error ? error.message : "unknown error") + "\n");
  process.exitCode = 1;
}).finally(async () => prisma.$disconnect());
