export type ArtifactScanResult = "CLEAN" | "INFECTED" | "ERROR";
export type ArtifactState = "QUARANTINED" | "SCANNED" | "AVAILABLE" | "REJECTED" | "DELETED";

const allowedMimeTypes = new Set(["application/pdf", "image/jpeg", "image/png", "image/tiff"]);
const maxBytes = 50 * 1024 * 1024;

export function isSafePrivateArtifactMetadata(input: {
  accountId: string;
  storageObjectKey: string;
  mimeType: string;
  byteSize: number;
  sha256: string;
  encryptionKeyVersion: string;
}): boolean {
  const prefix = "private/" + input.accountId + "/";
  const keyIsSafe = input.storageObjectKey.startsWith(prefix)
    && /^[A-Za-z0-9._/-]{1,400}$/.test(input.storageObjectKey.slice(prefix.length))
    && !input.storageObjectKey.includes("..");
  return /^[A-Za-z0-9_-]{1,128}$/.test(input.accountId)
    && keyIsSafe
    && allowedMimeTypes.has(input.mimeType)
    && Number.isSafeInteger(input.byteSize) && input.byteSize >= 1 && input.byteSize <= maxBytes
    && /^[a-f0-9]{64}$/i.test(input.sha256)
    && /^[A-Za-z0-9._-]{1,80}$/.test(input.encryptionKeyVersion);
}

/** Malware scanning alone never makes a document downloadable. */
export function nextArtifactStateAfterScan(current: ArtifactState, result: ArtifactScanResult): ArtifactState {
  if (current !== "QUARANTINED") return current;
  if (result === "CLEAN") return "SCANNED";
  if (result === "INFECTED") return "REJECTED";
  return "QUARANTINED";
}

export function canPublishArtifact(input: {
  current: ArtifactState;
  scanResult: ArtifactScanResult | null;
  reviewedAndApproved: boolean;
}): boolean {
  return input.current === "SCANNED"
    && input.scanResult === "CLEAN"
    && input.reviewedAndApproved === true;
}
