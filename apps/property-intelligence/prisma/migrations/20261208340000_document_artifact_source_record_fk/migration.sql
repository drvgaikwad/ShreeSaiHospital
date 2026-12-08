ALTER TABLE "DocumentArtifact" ADD CONSTRAINT "DocumentArtifact_sourceRecordId_fkey" FOREIGN KEY ("sourceRecordId") REFERENCES "SourceRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
