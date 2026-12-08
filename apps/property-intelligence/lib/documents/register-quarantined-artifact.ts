import { Prisma, type PrismaClient } from "@prisma/client";
import { authorizeParcelAccessByPurchase } from "@/lib/payments/parcel-access";

const ALLOWED_MIME = new Set(["application/pdf", "image/jpeg", "image/png", "image/tiff"]);
const MAX_BYTES = 50 * 1024 * 1024;

export type RegisterArtifactResult =
  | { outcome: "ARTIFACT_QUARANTINED"; artifactId: string }
  | { outcome: "AUTHENTICATION_REQUIRED" | "ACCESS_DENIED" | "INVALID_ARTIFACT" | "JOB_NOT_FOUND" | "JOB_NOT_IN_PROGRESS" | "SOURCE_NOT_APPROVED" | "SOURCE_RECORD_MISMATCH" | "MANUAL_REVIEW" };

/**
 * Registers metadata for an object already uploaded by a trusted server-side
 * storage adapter. It never accepts a public URL or raw browser upload path.
 * The artifact remains quarantined until malware scanning and review finish.
 */
export async function registerQuarantinedArtifact(
  db: PrismaClient,
  input: {
    sessionToken: string | null;
    retrievalJobId: string;
    storageObjectKey: string;
    originalFileName?: string;
    mimeType: string;
    byteSize: number;
    sha256: string;
    encryptionKeyVersion: string;
    sourceRecordId?: string;
    sourcePublishedAt?: Date;
  },
  now = new Date()
): Promise<RegisterArtifactResult> {
  if (!input.retrievalJobId || input.retrievalJobId.length > 128
      || !/^private\/[A-Za-z0-9_-]{1,128}\/[A-Za-z0-9/_-]{1,400}$/.test(input.storageObjectKey ?? "")
      || input.storageObjectKey.includes("..")
      || !ALLOWED_MIME.has(input.mimeType)
      || !Number.isSafeInteger(input.byteSize) || input.byteSize < 1 || input.byteSize > MAX_BYTES
      || !/^[a-f0-9]{64}$/i.test(input.sha256 ?? "")
      || !/^[A-Za-z0-9._-]{1,80}$/.test(input.encryptionKeyVersion ?? "")) {
    return { outcome: "INVALID_ARTIFACT" };
  }
  const access = await authorizeParcelAccessByPurchase(db, {
    sessionToken: input.sessionToken,
    purchaseOrderId: (await db.documentRetrievalJob.findUnique({
      where: { id: input.retrievalJobId }, select: { purchaseOrderId: true }
    }))?.purchaseOrderId ?? ""
  }, now);
  if (access.outcome === "AUTHENTICATION_REQUIRED") return { outcome: "AUTHENTICATION_REQUIRED" };
  if (access.outcome !== "ENTITLED") return { outcome: "ACCESS_DENIED" };

  const job = await db.documentRetrievalJob.findUnique({
    where: { id: input.retrievalJobId },
    select: {
      id: true, accountId: true, parcelId: true, purchaseOrderId: true,
      sourceRegistryId: true, status: true,
      sourceRegistry: { select: { enabled: true, termsReviewed: true } }
    }
  });
  if (!job || job.accountId === "" || job.accountId !== (await db.customerSession.findFirst({
    where: { tokenHash: { not: "" }, revokedAt: null, expiresAt: { gt: now }, accountId: job.accountId },
    select: { accountId: true }
  }))?.accountId) return { outcome: "JOB_NOT_FOUND" };
  if (job.parcelId !== access.parcelId || job.purchaseOrderId === "") return { outcome: "ACCESS_DENIED" };
  if (job.status !== "IN_PROGRESS") return { outcome: "JOB_NOT_IN_PROGRESS" };
  if (!job.sourceRegistry.enabled || !job.sourceRegistry.termsReviewed) return { outcome: "SOURCE_NOT_APPROVED" };

  if (input.sourceRecordId) {
    const sourceRecord = await db.sourceRecord.findFirst({
      where: { id: input.sourceRecordId, parcelId: job.parcelId, sourceRegistryId: job.sourceRegistryId },
      select: { id: true }
    });
    if (!sourceRecord) return { outcome: "SOURCE_RECORD_MISMATCH" };
  }

  const objectAccount = input.storageObjectKey.split("/")[1];
  if (objectAccount !== job.accountId) return { outcome: "INVALID_ARTIFACT" };

  try {
    const artifact = await db.$transaction(async tx => {
      const created = await tx.documentArtifact.create({
        data: {
          retrievalJobId: job.id,
          accountId: job.accountId,
          parcelId: job.parcelId,
          sourceRegistryId: job.sourceRegistryId,
          ...(input.sourceRecordId ? { sourceRecordId: input.sourceRecordId } : {}),
          storageObjectKey: input.storageObjectKey,
          ...(input.originalFileName ? { originalFileName: input.originalFileName.replace(/[\\/\u0000-\u001f]/g, "").slice(0, 240) } : {}),
          mimeType: input.mimeType,
          byteSize: BigInt(input.byteSize),
          sha256: input.sha256.toLowerCase(),
          status: "QUARANTINED",
          encryptionKeyVersion: input.encryptionKeyVersion,
          ...(input.sourcePublishedAt ? { sourcePublishedAt: input.sourcePublishedAt } : {}),
          retrievedAt: now
        },
        select: { id: true }
      });
      await tx.documentRetrievalEvent.create({
        data: {
          retrievalJobId: job.id,
          eventType: "ARTIFACT_QUARANTINED",
          detail: "Private artifact metadata registered; malware scan and review are still required."
        }
      });
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return { outcome: "ARTIFACT_QUARANTINED", artifactId: artifact.id };
  } catch {
    return { outcome: "MANUAL_REVIEW" };
  }
}
