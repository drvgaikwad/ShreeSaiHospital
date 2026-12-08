CREATE TYPE "SearchType_new" AS ENUM ('PERSON', 'PARCEL', 'DOCUMENT', 'REGISTRATION');
ALTER TABLE "SearchRequest" ALTER COLUMN "searchType" TYPE "SearchType_new" USING ("searchType"::text::"SearchType_new");
DROP TYPE "SearchType";
ALTER TYPE "SearchType_new" RENAME TO "SearchType";

CREATE TABLE "RegistrationDetail" (
  "id" TEXT PRIMARY KEY,
  "villageId" TEXT NOT NULL REFERENCES "Village"("id"),
  "sourceRecordId" TEXT NOT NULL UNIQUE REFERENCES "SourceRecord"("id") ON DELETE CASCADE,
  "indexType" VARCHAR(40) NOT NULL DEFAULT 'INDEX_II',
  "registrationNumber" VARCHAR(120),
  "documentNumber" VARCHAR(120),
  "registrationYear" INTEGER,
  "subRegistrarOffice" VARCHAR(180),
  "instrumentType" VARCHAR(120),
  "executionDate" TIMESTAMP(3),
  "registrationDate" TIMESTAMP(3),
  "considerationAmount" DECIMAL(18,2),
  "marketValue" DECIMAL(18,2),
  "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
  "documentAvailability" VARCHAR(60),
  "documentAccessReferenceEnc" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RegistrationDetail_registrationYear_range" CHECK ("registrationYear" IS NULL OR ("registrationYear" >= 1800 AND "registrationYear" <= 2200)),
  CONSTRAINT "RegistrationDetail_consideration_nonnegative" CHECK ("considerationAmount" IS NULL OR "considerationAmount" >= 0),
  CONSTRAINT "RegistrationDetail_market_nonnegative" CHECK ("marketValue" IS NULL OR "marketValue" >= 0)
);
CREATE INDEX "RegistrationDetail_villageId_registrationDate_idx" ON "RegistrationDetail"("villageId","registrationDate");
CREATE INDEX "RegistrationDetail_registrationNumber_registrationYear_idx" ON "RegistrationDetail"("registrationNumber","registrationYear");
CREATE INDEX "RegistrationDetail_documentNumber_registrationYear_idx" ON "RegistrationDetail"("documentNumber","registrationYear");
CREATE INDEX "RegistrationDetail_subRegistrarOffice_registrationDate_idx" ON "RegistrationDetail"("subRegistrarOffice","registrationDate");
CREATE INDEX "RegistrationDetail_instrumentType_registrationDate_idx" ON "RegistrationDetail"("instrumentType","registrationDate");
