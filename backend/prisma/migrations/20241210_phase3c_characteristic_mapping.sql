-- Phase 3C Characteristic Mapping Schema
-- Database backup created: dev.db.backup_before_phase3c_2026-12-10_20-38-47

CREATE TABLE "CharacteristicSource" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sksWorkspaceId" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "documentName" TEXT NOT NULL,
    "documentPath" TEXT,
    "revision" TEXT,
    "uploadedById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CharacteristicSource_sksWorkspaceId_fkey" FOREIGN KEY ("sksWorkspaceId") REFERENCES "SksWorkspace" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CharacteristicSource_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "CharacteristicSource_sksWorkspaceId_sourceType_idx" ON "CharacteristicSource"("sksWorkspaceId", "sourceType");

CREATE TABLE "Characteristic" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sourceId" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "characteristicNumber" TEXT,
    "description" TEXT NOT NULL,
    "specification" TEXT,
    "unit" TEXT,
    "pageReference" INTEGER,
    "locationReference" TEXT,
    "drawingCandidateId" TEXT UNIQUE,
    "metadata" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Characteristic_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "CharacteristicSource" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Characteristic_drawingCandidateId_fkey" FOREIGN KEY ("drawingCandidateId") REFERENCES "EngineeringAnalysisCandidate" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Characteristic_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "Characteristic_sourceId_sourceType_idx" ON "Characteristic"("sourceId", "sourceType");
CREATE INDEX "Characteristic_drawingCandidateId_idx" ON "Characteristic"("drawingCandidateId");

CREATE TABLE "CharacteristicMapping" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sksWorkspaceId" TEXT NOT NULL,
    "fromCharacteristicId" TEXT NOT NULL,
    "toCharacteristicId" TEXT NOT NULL,
    "mappingType" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "explanation" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CharacteristicMapping_sksWorkspaceId_fkey" FOREIGN KEY ("sksWorkspaceId") REFERENCES "SksWorkspace" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CharacteristicMapping_fromCharacteristicId_fkey" FOREIGN KEY ("fromCharacteristicId") REFERENCES "Characteristic" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CharacteristicMapping_toCharacteristicId_fkey" FOREIGN KEY ("toCharacteristicId") REFERENCES "Characteristic" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CharacteristicMapping_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CharacteristicMapping_unique_mapping" UNIQUE ("fromCharacteristicId", "toCharacteristicId")
);

CREATE INDEX "CharacteristicMapping_sksWorkspaceId_status_idx" ON "CharacteristicMapping"("sksWorkspaceId", "status");
CREATE INDEX "CharacteristicMapping_mappingType_status_idx" ON "CharacteristicMapping"("mappingType", "status");

CREATE TABLE "CharacteristicMappingReview" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "mappingId" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "decision" TEXT NOT NULL,
    "correction" TEXT,
    "comment" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CharacteristicMappingReview_mappingId_fkey" FOREIGN KEY ("mappingId") REFERENCES "CharacteristicMapping" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CharacteristicMappingReview_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CharacteristicMappingReview_unique_sequence" UNIQUE ("mappingId", "sequence")
);

CREATE INDEX "CharacteristicMappingReview_reviewerId_createdAt_idx" ON "CharacteristicMappingReview"("reviewerId", "createdAt");
