CREATE TABLE "CharacteristicSource" (
    CONSTRAINT "CharacteristicSource_sksWorkspaceId_fkey" FOREIGN KEY ("sksWorkspaceId") REFERENCES "SksWorkspace" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CharacteristicSource_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
CREATE INDEX "CharacteristicSource_sksWorkspaceId_sourceType_idx" ON "CharacteristicSource"("sksWorkspaceId", "sourceType");
CREATE TABLE "Characteristic" (
    CONSTRAINT "Characteristic_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "CharacteristicSource" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Characteristic_drawingCandidateId_fkey" FOREIGN KEY ("drawingCandidateId") REFERENCES "EngineeringAnalysisCandidate" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Characteristic_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
CREATE INDEX "Characteristic_sourceId_sourceType_idx" ON "Characteristic"("sourceId", "sourceType");
CREATE INDEX "Characteristic_drawingCandidateId_idx" ON "Characteristic"("drawingCandidateId");
CREATE TABLE "CharacteristicMapping" (
    CONSTRAINT "CharacteristicMapping_sksWorkspaceId_fkey" FOREIGN KEY ("sksWorkspaceId") REFERENCES "SksWorkspace" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CharacteristicMapping_fromCharacteristicId_fkey" FOREIGN KEY ("fromCharacteristicId") REFERENCES "Characteristic" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CharacteristicMapping_toCharacteristicId_fkey" FOREIGN KEY ("toCharacteristicId") REFERENCES "Characteristic" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CharacteristicMapping_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CharacteristicMapping_unique_mapping" UNIQUE ("fromCharacteristicId", "toCharacteristicId")
CREATE INDEX "CharacteristicMapping_sksWorkspaceId_status_idx" ON "CharacteristicMapping"("sksWorkspaceId", "status");
CREATE INDEX "CharacteristicMapping_mappingType_status_idx" ON "CharacteristicMapping"("mappingType", "status");
CREATE TABLE "CharacteristicMappingReview" (
    CONSTRAINT "CharacteristicMappingReview_mappingId_fkey" FOREIGN KEY ("mappingId") REFERENCES "CharacteristicMapping" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CharacteristicMappingReview_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CharacteristicMappingReview_unique_sequence" UNIQUE ("mappingId", "sequence")
CREATE INDEX "CharacteristicMappingReview_reviewerId_createdAt_idx" ON "CharacteristicMappingReview"("reviewerId", "createdAt");
-- Check foreign key constraints
-- 6. Unique constraint prevents duplicate mappings
