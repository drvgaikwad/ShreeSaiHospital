import test from "node:test";
import assert from "node:assert/strict";
import { canPublishArtifact, isSafePrivateArtifactMetadata, nextArtifactStateAfterScan } from "../lib/documents/artifact-policy";

const valid = {
  accountId: "account_123",
  storageObjectKey: "private/account_123/2026/12/document-abc.pdf",
  mimeType: "application/pdf",
  byteSize: 1024,
  sha256: "a".repeat(64),
  encryptionKeyVersion: "kms-v1"
};

test("artifact metadata must be private, tenant-scoped, bounded and checksummed", () => {
  assert.equal(isSafePrivateArtifactMetadata(valid), true);
  assert.equal(isSafePrivateArtifactMetadata({ ...valid, storageObjectKey: "https://example.test/file.pdf" }), false);
  assert.equal(isSafePrivateArtifactMetadata({ ...valid, storageObjectKey: "private/another-account/file.pdf" }), false);
  assert.equal(isSafePrivateArtifactMetadata({ ...valid, storageObjectKey: "private/account_123/../public/file.pdf" }), false);
  assert.equal(isSafePrivateArtifactMetadata({ ...valid, mimeType: "text/html" }), false);
  assert.equal(isSafePrivateArtifactMetadata({ ...valid, byteSize: 60 * 1024 * 1024 }), false);
  assert.equal(isSafePrivateArtifactMetadata({ ...valid, sha256: "bad" }), false);
});

test("clean scan moves artifact only to SCANNED; infected artifacts are rejected", () => {
  assert.equal(nextArtifactStateAfterScan("QUARANTINED", "CLEAN"), "SCANNED");
  assert.equal(nextArtifactStateAfterScan("QUARANTINED", "INFECTED"), "REJECTED");
  assert.equal(nextArtifactStateAfterScan("QUARANTINED", "ERROR"), "QUARANTINED");
  assert.equal(nextArtifactStateAfterScan("AVAILABLE", "INFECTED"), "AVAILABLE");
});

test("artifact cannot become downloadable without clean scan and explicit approval", () => {
  assert.equal(canPublishArtifact({ current: "QUARANTINED", scanResult: "CLEAN", reviewedAndApproved: true }), false);
  assert.equal(canPublishArtifact({ current: "SCANNED", scanResult: "ERROR", reviewedAndApproved: true }), false);
  assert.equal(canPublishArtifact({ current: "SCANNED", scanResult: "CLEAN", reviewedAndApproved: false }), false);
  assert.equal(canPublishArtifact({ current: "SCANNED", scanResult: "CLEAN", reviewedAndApproved: true }), true);
});
