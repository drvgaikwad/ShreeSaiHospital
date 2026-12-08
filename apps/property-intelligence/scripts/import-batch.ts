import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { Prisma, SourceAccessMethod, SourceRecordStatus } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { assertSourceEligible } from "../lib/discovery/source-policy";
import { createNameMatchToken, detectNameScript } from "../lib/discovery/name-normalization";
import { encryptSearchPayload } from "../lib/search-encryption";
import {
  MAX_IMPORT_BYTES,
  hashImportRecord,
  validateImportBatch
} from "../lib/ingestion/contract";

function encryptedEnvelope(value: string): string {
  return JSON.stringify(encryptSearchPayload(value));
}

async function main() {
  const filePath = process.argv[2];
  const importedBy = process.env.IMPORT_OPERATOR_ID?.trim();
  if (!filePath) throw new Error("Usage: npm run db:import -- /absolute/path/to/approved-batch.json");
  if (!importedBy) throw new Error("IMPORT_OPERATOR_ID must identify the authorised operator.");
  const bytes = await readFile(filePath);
  if (bytes.byteLength > MAX_IMPORT_BYTES) throw new Error(`Import file exceeds ${MAX_IMPORT_BYTES} bytes.`);

  const raw = JSON.parse(bytes.toString("utf8")) as Record<string, unknown>;
  if (raw._templateOnly === true) throw new Error("The example template cannot be imported.");
  const batch = validateImportBatch(raw);
  const registry = await prisma.sourceRegistry.findUnique({ where: { id: batch.sourceRegistryId } });
  if (!registry) throw new Error("Source registry entry was not found.");
  assertSourceEligible(registry);
  if (registry.accessMethod !== batch.accessMethod as SourceAccessMethod) {
    throw new Error("Batch access method does not match the approved source registry.");
  }
  if (registry.stateCode && batch.records.some((record) => record.stateCode !== registry.stateCode)) {
    throw new Error("A record stateCode does not match the source registry state.");
  }

  const payloadHash = createHash("sha256").update(bytes).digest("hex");
  const result = await prisma.$transaction(async (tx) => {
    const importBatch = await tx.importBatch.create({
      data: {
        sourceRegistryId: registry.id,
        accessMethod: batch.accessMethod,
        authorizationReference: batch.authorizationReference,
        importedBy,
        payloadHash,
        recordCount: batch.records.length
      }
    });

    let importedCount = 0;
    let skippedCount = 0;

    for (const record of batch.records) {
      const state = await tx.state.findUnique({ where: { code: record.stateCode } });
      if (!state) throw new Error(`Official geography master is missing state ${record.stateCode}.`);
      const district = await tx.district.findUnique({
        where: { stateId_name: { stateId: state.id, name: record.district } }
      });
      if (!district) throw new Error(`Official geography master is missing district: ${record.district}.`);
      const taluka = await tx.taluka.findUnique({
        where: { districtId_name: { districtId: district.id, name: record.taluka } }
      });
      if (!taluka) throw new Error(`Official geography master is missing taluka: ${record.taluka}.`);
      const village = await tx.village.findUnique({
        where: { talukaId_name: { talukaId: taluka.id, name: record.village } }
      });
      if (!village) throw new Error(`Official geography master is missing village: ${record.village}.`);

      const contentHash = hashImportRecord(record);
      const existing = await tx.sourceRecord.findFirst({
        where: {
          sourceRegistryId: registry.id,
          externalRecordKey: record.externalRecordKey,
          contentHash
        },
        select: { id: true }
      });
      if (existing) {
        skippedCount++;
        continue;
      }

      const parcel = record.surveyNumber
        ? await tx.propertyParcel.upsert({
            where: {
              villageId_surveyNumber_subDivision: {
                villageId: village.id,
                surveyNumber: record.surveyNumber,
                subDivision: record.subDivision ?? ""
              }
            },
            create: {
              villageId: village.id,
              surveyNumber: record.surveyNumber,
              subDivision: record.subDivision ?? "",
              ...(record.ulpin ? { ulpin: record.ulpin } : {})
            },
            update: record.ulpin ? { ulpin: record.ulpin } : {}
          })
        : null;

      await tx.sourceRecord.updateMany({
        where: {
          sourceRegistryId: registry.id,
          externalRecordKey: record.externalRecordKey,
          status: SourceRecordStatus.ACTIVE
        },
        data: { status: SourceRecordStatus.SUPERSEDED }
      });

      const sourceRecord = await tx.sourceRecord.create({
        data: {
          sourceRegistryId: registry.id,
          importBatchId: importBatch.id,
          parcelId: parcel?.id,
          externalRecordKey: record.externalRecordKey,
          recordType: record.recordType,
          status: SourceRecordStatus.ACTIVE,
          sourcePublishedAt: record.sourcePublishedAt ? new Date(record.sourcePublishedAt) : null,
          retrievedAt: new Date(batch.retrievedAt),
          contentHash,
          documentRefEnc: record.sourceDocumentReference
            ? encryptedEnvelope(record.sourceDocumentReference)
            : null
        }
      });

      if (record.registration) {
        const registration = record.registration;
        await tx.registrationDetail.create({
          data: {
            sourceRecordId: sourceRecord.id,
            villageId: village.id,
            indexType: registration.indexType || "INDEX_II",
            registrationNumber: registration.registrationNumber,
            documentNumber: registration.documentNumber,
            registrationYear: registration.registrationYear,
            subRegistrarOffice: registration.subRegistrarOffice,
            instrumentType: registration.instrumentType,
            executionDate: registration.executionDate ? new Date(registration.executionDate) : null,
            registrationDate: registration.registrationDate ? new Date(registration.registrationDate) : null,
            considerationAmount: registration.considerationAmount,
            marketValue: registration.marketValue,
            documentAvailability: registration.documentAvailability,
            documentAccessReferenceEnc: registration.documentAccessReference
              ? encryptedEnvelope(registration.documentAccessReference)
              : null
          }
        });
      }

      if (parcel) {
        for (const party of record.parties) {
          // Do not merge people merely because their names match. Identity
          // resolution is a separate evidence-based process.
          const person = await tx.personEntity.create({
            data: {
              primaryNameEnc: encryptedEnvelope(party.name),
              nameToken: createNameMatchToken(party.name)
            }
          });
          await tx.parcelPersonLink.create({
            data: {
              parcelId: parcel.id,
              personId: person.id,
              sourceRecordId: sourceRecord.id,
              role: party.role,
              roleAsRecorded: party.roleAsRecorded,
              evidenceNoteEnc: party.roleAsRecorded
                ? encryptedEnvelope(party.roleAsRecorded)
                : null
            }
          });
          for (const variant of party.nameVariants ?? []) {
            const variantToken = createNameMatchToken(variant.name);
            if (variantToken === person.nameToken) continue;
            await tx.personNameVariant.upsert({
              where: { personId_nameToken: { personId: person.id, nameToken: variantToken } },
              create: {
                personId: person.id,
                sourceRecordId: sourceRecord.id,
                nameEnc: encryptedEnvelope(variant.name),
                nameToken: variantToken,
                language: variant.language,
                script: detectNameScript(variant.name)
              },
              update: {}
            });
          }
        }
      }
      importedCount++;
    }

    await tx.importBatch.update({
      where: { id: importBatch.id },
      data: { importedCount, skippedCount }
    });
    await tx.importAuditEvent.create({
      data: {
        importBatchId: importBatch.id,
        action: "BATCH_IMPORTED",
        detail: `Imported ${importedCount}; unchanged duplicates skipped ${skippedCount}; source ${registry.id}.`
      }
    });
    return { batchId: importBatch.id, importedCount, skippedCount };
  }, { maxWait: 10_000, timeout: 120_000 });

  // Deliberately report counts only; never print names or source payloads.
  process.stdout.write(JSON.stringify({ ok: true, ...result }) + "\n");
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Import failed.";
    process.stderr.write(`Import failed: ${message}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
