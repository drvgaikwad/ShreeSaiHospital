import { createCipheriv, randomBytes } from "node:crypto";

export function encryptSearchPayload(value: unknown) {
  const keyHex = process.env.DATA_ENCRYPTION_KEY;
  if (!keyHex || !/^[0-9a-fA-F]{64}$/.test(keyHex)) {
    throw new Error("DATA_ENCRYPTION_KEY must be a 32-byte hex key");
  }

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(keyHex, "hex"), iv);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(value), "utf8"),
    cipher.final()
  ]);

  return {
    payloadCiphertext: ciphertext.toString("base64"),
    payloadIv: iv.toString("hex"),
    payloadTag: cipher.getAuthTag().toString("hex")
  };
}
