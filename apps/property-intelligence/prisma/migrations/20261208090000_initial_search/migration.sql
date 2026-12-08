CREATE TYPE "SearchType" AS ENUM ('PERSON', 'PARCEL', 'DOCUMENT');
CREATE TYPE "SearchStatus" AS ENUM ('RECEIVED', 'QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED');

CREATE TABLE "SearchRequest" (
  "id" TEXT NOT NULL,
  "searchType" "SearchType" NOT NULL,
  "status" "SearchStatus" NOT NULL DEFAULT 'RECEIVED',
  "payloadCiphertext" TEXT NOT NULL,
  "payloadIv" VARCHAR(32) NOT NULL,
  "payloadTag" VARCHAR(32) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SearchRequest_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SearchEvent" (
  "id" TEXT NOT NULL,
  "searchRequestId" TEXT NOT NULL,
  "eventType" VARCHAR(60) NOT NULL,
  "detail" VARCHAR(500),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SearchEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SearchRequest_searchType_createdAt_idx" ON "SearchRequest"("searchType", "createdAt");
CREATE INDEX "SearchRequest_status_createdAt_idx" ON "SearchRequest"("status", "createdAt");
CREATE INDEX "SearchEvent_searchRequestId_createdAt_idx" ON "SearchEvent"("searchRequestId", "createdAt");

ALTER TABLE "SearchEvent" ADD CONSTRAINT "SearchEvent_searchRequestId_fkey"
FOREIGN KEY ("searchRequestId") REFERENCES "SearchRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
