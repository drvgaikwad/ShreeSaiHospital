import { prisma } from "../lib/prisma";
import { assertSourceEligible } from "../lib/discovery/source-policy";

function required(value: string | undefined, label: string, max: number): string {
  const result = value?.trim();
  if (!result || result.length > max) throw new Error(label + " is required (maximum " + max + " characters).");
  return result;
}

async function main() {
  const geometryId = required(process.argv[2], "geometryId", 100);
  const operator = required(process.env.IMPORT_OPERATOR_ID, "IMPORT_OPERATOR_ID", 160);
  const note = required(process.env.GEOMETRY_REVIEW_NOTE, "GEOMETRY_REVIEW_NOTE", 1000);
  const accuracyRaw = required(process.env.GEOMETRY_ACCURACY_M, "GEOMETRY_ACCURACY_M", 30);
  const accuracy = Number(accuracyRaw);
  if (!Number.isFinite(accuracy) || accuracy <= 0 || accuracy > 100_000) {
    throw new Error("GEOMETRY_ACCURACY_M must be a measured positive value in metres (maximum 100000).");
  }

  const geometry = await prisma.parcelGeometry.findUnique({
    where: { id: geometryId },
    include: {
      sourceRegistry: true,
      parcel: { select: { id: true, surveyNumber: true, subDivision: true, village: { select: { name: true, taluka: { select: { name: true, district: { select: { name: true, state: { select: { name: true } } } } } } } } },
      importBatch: { select: { id: true } }
    }
  });
  if (!geometry) throw new Error("Parcel geometry was not found.");
  if (geometry.verificationStatus !== "UNREVIEWED") {
    throw new Error("Only UNREVIEWED geometry can be verified; current status is " + geometry.verificationStatus + ".");
  }
  assertSourceEligible(geometry.sourceRegistry);
  if (geometry.sourceRegistry.recordCategory !== "PARCEL_GEOMETRY") {
    throw new Error("Source registry category must be PARCEL_GEOMETRY.");
  }
  if (!geometry.licenseNote?.trim()) throw new Error("A recorded reuse/licence note is required before verification.");
  if (!geometry.sourceFeatureKey?.trim()) throw new Error("A source feature key is required to trace the source geometry.");
  if (geometry.crs !== "EPSG:4326" || !["Polygon", "MultiPolygon"].includes(geometry.geometryType)) {
    throw new Error("Geometry CRS/type is not eligible for verification.");
  }

  const result = await prisma.$transaction(async tx => {
    const updated = await tx.parcelGeometry.updateMany({
      where: { id: geometry.id, verificationStatus: "UNREVIEWED" },
      data: {
        verificationStatus: "VERIFIED",
        reviewedBy: operator,
        reviewedAt: new Date(),
        verificationNote: note,
        positionalAccuracyM: accuracy
      }
    });
    if (updated.count !== 1) throw new Error("Geometry status changed during review; reload and review again.");
    if (geometry.importBatch?.id) {
      await tx.importAuditEvent.create({
        data: {
          importBatchId: geometry.importBatch.id,
          action: "PARCEL_GEOMETRY_VERIFIED",
          detail: "Geometry " + geometry.id + " verified by " + operator + "; measured positional accuracy " + accuracy + " m. " + note.slice(0, 300)
        }
      });
    }
    return { geometryId: geometry.id, parcelId: geometry.parcel.id, status: "VERIFIED", reviewedBy: operator, positionalAccuracyM: accuracy };
  });
  process.stdout.write(JSON.stringify({ ok: true, ...result }) + "\n");
}

main().catch((error: unknown) => {
  process.stderr.write("Parcel geometry review failed: " + (error instanceof Error ? error.message : "unknown error") + "\n");
  process.exitCode = 1;
}).finally(async () => prisma.$disconnect());
