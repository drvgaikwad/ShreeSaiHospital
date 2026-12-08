import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { Prisma, SourceAccessMethod } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { assertSourceEligible } from "../lib/discovery/source-policy";

type Position = number[];
type Geometry = { type: "Polygon" | "MultiPolygon"; coordinates: unknown };
type Feature = { type: "Feature"; id?: string | number; properties?: Record<string, unknown>; geometry: Geometry | null };
type FeatureCollection = { type: "FeatureCollection"; features: Feature[]; _templateOnly?: boolean; sourceRegistryId: string; accessMethod: SourceAccessMethod; authorizationReference?: string; licenseNote: string; retrievedAt?: string; sourceCapturedAt?: string };
const MAX_BYTES = 50 * 1024 * 1024;
const MAX_FEATURES = 50_000;
const MAX_VERTICES = 100_000;

function requiredString(value: unknown, label: string, max = 500): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) throw new Error(label + " is required.");
  return value.trim();
}
function position(value: unknown): Position {
  if (!Array.isArray(value) || value.length < 2 || value.length > 3) throw new Error("Coordinates must contain longitude, latitude and optional altitude.");
  const coords = value.map(Number);
  if (!coords.every(Number.isFinite) || coords[0] < -180 || coords[0] > 180 || coords[1] < -90 || coords[1] > 90) throw new Error("Coordinates are outside valid EPSG:4326 bounds.");
  return coords;
}
function ring(value: unknown, state: { count: number }): Position[] {
  if (!Array.isArray(value) || value.length < 4) throw new Error("Polygon rings require at least four positions.");
  const points = value.map(item => { state.count++; if (state.count > MAX_VERTICES) throw new Error("Feature exceeds vertex limit."); return position(item); });
  const first = points[0], last = points[points.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) throw new Error("Polygon rings must be closed.");
  return points;
}
function validateGeometry(geometry: Geometry): { type: string; coordinates: unknown; bbox: [number, number, number, number] } {
  if (!geometry || !["Polygon", "MultiPolygon"].includes(geometry.type)) throw new Error("Only Polygon and MultiPolygon parcel geometry is accepted.");
  const state = { count: 0 }, positions: Position[] = [];
  const polygon = (value: unknown) => {
    if (!Array.isArray(value) || !value.length) throw new Error("Polygon requires at least one linear ring.");
    return value.map(r => { const points = ring(r, state); positions.push(...points); return points; });
  };
  const coordinates = geometry.type === "Polygon"
    ? polygon(geometry.coordinates)
    : (() => {
        if (!Array.isArray(geometry.coordinates) || !geometry.coordinates.length) throw new Error("MultiPolygon requires polygons.");
        return geometry.coordinates.map(polygon);
      })();
  if (!positions.length) throw new Error("Geometry has no coordinates.");
  let minLongitude = Infinity, minLatitude = Infinity, maxLongitude = -Infinity, maxLatitude = -Infinity;
  for (const point of positions) {
    minLongitude = Math.min(minLongitude, point[0]);
    minLatitude = Math.min(minLatitude, point[1]);
    maxLongitude = Math.max(maxLongitude, point[0]);
    maxLatitude = Math.max(maxLatitude, point[1]);
  }
  return { type: geometry.type, coordinates, bbox: [minLongitude, minLatitude, maxLongitude, maxLatitude] };
}
async function main() {
  const path = process.argv[2], operator = process.env.IMPORT_OPERATOR_ID?.trim();
  if (!path || !operator) throw new Error("Usage: npm run db:import-parcel-geometry -- file.geojson (with IMPORT_OPERATOR_ID set).");
  const bytes = await readFile(path);
  if (bytes.byteLength > MAX_BYTES) throw new Error("Geometry file exceeds 50 MiB.");
  const input = JSON.parse(bytes.toString("utf8")) as FeatureCollection;
  if (input._templateOnly) throw new Error("Template files cannot be imported.");
  if (input.type !== "FeatureCollection" || !Array.isArray(input.features) || !input.features.length || input.features.length > MAX_FEATURES) throw new Error("A FeatureCollection with 1–50,000 features is required.");
  const sourceRegistryId = requiredString(input.sourceRegistryId, "sourceRegistryId", 100);
  const licenseNote = requiredString(input.licenseNote, "licenseNote");
  const retrievedAt = input.retrievedAt ? new Date(input.retrievedAt) : new Date();
  const sourceCapturedAt = input.sourceCapturedAt ? new Date(input.sourceCapturedAt) : null;
  if (Number.isNaN(retrievedAt.getTime()) || (sourceCapturedAt && Number.isNaN(sourceCapturedAt.getTime()))) throw new Error("Invalid source date.");
  if ((input.accessMethod === "CUSTOMER_UPLOAD" || input.accessMethod === "CUSTOMER_AUTHORISATION") && !input.authorizationReference) throw new Error("Customer geometry requires an authorisation reference.");

  const validated = input.features.map((feature, index) => {
    if (feature?.type !== "Feature" || !feature.geometry || !feature.properties) throw new Error("Feature " + index + " is incomplete.");
    const parcelId = requiredString(feature.properties.parcelId, "Feature " + index + " parcelId", 100);
    const sourceFeatureKey = String(feature.properties.sourceFeatureKey ?? feature.id ?? "").trim();
    if (sourceFeatureKey.length > 180) throw new Error("Feature key exceeds 180 characters.");
    const result = validateGeometry(feature.geometry);
    return { parcelId, sourceFeatureKey: sourceFeatureKey || null, ...result };
  });
  const payloadHash = createHash("sha256").update(bytes).digest("hex");
  const registry = await prisma.sourceRegistry.findUnique({ where: { id: sourceRegistryId } });
  if (!registry) throw new Error("Parcel geometry source registry entry was not found.");
  assertSourceEligible(registry);
  if (registry.recordCategory !== "PARCEL_GEOMETRY") throw new Error("Source category must be PARCEL_GEOMETRY.");
  if (registry.accessMethod !== input.accessMethod) throw new Error("Access method does not match the approved source registry.");

  const result = await prisma.$transaction(async tx => {
    const batch = await tx.importBatch.create({ data: {
      sourceRegistryId, accessMethod: input.accessMethod, authorizationReference: input.authorizationReference,
      importedBy: operator, payloadHash, recordCount: validated.length
    }});
    let importedCount = 0, skippedCount = 0;
    for (const item of validated) {
      const parcel = await tx.propertyParcel.findUnique({ where: { id: item.parcelId }, select: { id: true } });
      if (!parcel) throw new Error("Parcel not found for geometry feature; import aborted.");
      if (item.sourceFeatureKey) {
        const duplicate = await tx.parcelGeometry.findFirst({ where: { sourceRegistryId, sourceFeatureKey: item.sourceFeatureKey, retrievedAt } , select: { id: true } });
        if (duplicate) { skippedCount++; continue; }
      }
      await tx.parcelGeometry.create({ data: {
        parcelId: item.parcelId, sourceRegistryId, importBatchId: batch.id,
        sourceFeatureKey: item.sourceFeatureKey, geometryType: item.type,
        geometry: { type: item.type, coordinates: item.coordinates } as Prisma.InputJsonValue,
        crs: "EPSG:4326", minLongitude: item.bbox[0], minLatitude: item.bbox[1],
        maxLongitude: item.bbox[2], maxLatitude: item.bbox[3],
        verificationStatus: "UNREVIEWED", licenseNote,
        sourceCapturedAt, retrievedAt
      }});
      importedCount++;
    }
    await tx.importBatch.update({ where: { id: batch.id }, data: { importedCount, skippedCount } });
    await tx.importAuditEvent.create({ data: { importBatchId: batch.id, action: "PARCEL_GEOMETRY_IMPORTED", detail: "Imported " + importedCount + " parcel geometries; skipped " + skippedCount + "." } });
    return { batchId: batch.id, importedCount, skippedCount, verificationStatus: "UNREVIEWED" };
  }, { maxWait: 10_000, timeout: 180_000 });
  process.stdout.write(JSON.stringify({ ok: true, ...result }) + "\n");
}
main().catch((error: unknown) => {
  process.stderr.write("Parcel geometry import failed: " + (error instanceof Error ? error.message : "unknown error") + "\n");
  process.exitCode = 1;
}).finally(async () => prisma.$disconnect());
