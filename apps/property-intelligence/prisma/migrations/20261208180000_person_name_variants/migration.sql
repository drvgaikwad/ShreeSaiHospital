CREATE TABLE "PersonNameVariant" (
 "id" TEXT PRIMARY KEY,
 "personId" TEXT NOT NULL REFERENCES "PersonEntity"("id") ON DELETE CASCADE,
 "sourceRecordId" TEXT NOT NULL REFERENCES "SourceRecord"("id") ON DELETE CASCADE,
 "nameEnc" TEXT NOT NULL,
 "nameToken" VARCHAR(128) NOT NULL,
 "language" VARCHAR(16),
 "script" VARCHAR(24) NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "PersonNameVariant_personId_nameToken_key" ON "PersonNameVariant"("personId","nameToken");
CREATE INDEX "PersonNameVariant_nameToken_idx" ON "PersonNameVariant"("nameToken");
CREATE INDEX "PersonNameVariant_sourceRecordId_idx" ON "PersonNameVariant"("sourceRecordId");
