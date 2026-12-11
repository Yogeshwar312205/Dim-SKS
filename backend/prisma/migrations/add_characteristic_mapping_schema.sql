-- Migration: Add Characteristic Mapping Schema for Phase 3C
-- Purpose: Enable traceable mapping between drawing, nomenclature, and LIR characteristics
-- Date: 2024-01-XX
-- Status: DRAFT (DO NOT RUN until reviewed and approved)

-- ============================================================================
-- TABLE 1: CharacteristicSource
-- Stores metadata about source documents (nomenclature, LIR, manual entries)
-- ============================================================================
CREATE TABLE "CharacteristicSource" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sksWorkspaceId" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,  -- "NOMENCLATURE", "LIR", "DRAWING", "MANUAL"
    "documentName" TEXT NOT NULL,
    "documentPath" TEXT,
    "revision" TEXT,
    "uploadedById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CharacteristicSource_sksWorkspaceId_fkey" FOREIGN KEY ("sksWorkspaceId") REFERENCES "SksWorkspace" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CharacteristicSource_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "CharacteristicSource_sksWorkspaceId_sourceType_idx" ON "CharacteristicSource"("sksWorkspaceId", "sourceType");

-- ============================================================================
-- TABLE 2: Characteristic
-- Unified storage for all characteristics (drawing, nomenclature, LIR)
-- ============================================================================
CREATE TABLE "Characteristic" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sourceId" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,  -- "NOMENCLATURE", "LIR", "DRAWING"
    "characteristicNumber" TEXT,  -- e.g., "1", "2a", "3.1"
    "description" TEXT NOT NULL,
    "specification" TEXT,  -- Nominal value, tolerance, etc.
    "unit" TEXT,
    "pageReference" INTEGER,
    "locationReference" TEXT,  -- View reference, section, detail
    "drawingCandidateId" TEXT UNIQUE,  -- Link to EngineeringAnalysisCandidate
    "metadata" TEXT NOT NULL,  -- JSON: tolerances, ranges, source-specific data
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Characteristic_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "CharacteristicSource" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Characteristic_drawingCandidateId_fkey" FOREIGN KEY ("drawingCandidateId") REFERENCES "EngineeringAnalysisCandidate" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Characteristic_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "Characteristic_sourceId_sourceType_idx" ON "Characteristic"("sourceId", "sourceType");
CREATE INDEX "Characteristic_drawingCandidateId_idx" ON "Characteristic"("drawingCandidateId");

-- ============================================================================
-- TABLE 3: CharacteristicMapping
-- Many-to-many mapping relationships between characteristics
-- ============================================================================
CREATE TABLE "CharacteristicMapping" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sksWorkspaceId" TEXT NOT NULL,
    "fromCharacteristicId" TEXT NOT NULL,
    "toCharacteristicId" TEXT NOT NULL,
    "mappingType" TEXT NOT NULL,  -- "DRAWING_TO_NOMENCLATURE", "NOMENCLATURE_TO_LIR", "DRAWING_TO_LIR"
    "status" TEXT NOT NULL,  -- "UNMAPPED", "SUGGESTED", "UNCONFIRMED", "CONFIRMED", "REJECTED"
    "explanation" TEXT,  -- Why this mapping was suggested/created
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

-- ============================================================================
-- TABLE 4: CharacteristicMappingReview
-- Review and approval history for mappings
-- ============================================================================
CREATE TABLE "CharacteristicMappingReview" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "mappingId" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,  -- Sequential review number
    "decision" TEXT NOT NULL,  -- "CONFIRM", "REJECT", "REQUEST_CLARIFICATION"
    "correction" TEXT,  -- Suggested corrections if rejecting
    "comment" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CharacteristicMappingReview_mappingId_fkey" FOREIGN KEY ("mappingId") REFERENCES "CharacteristicMapping" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CharacteristicMappingReview_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CharacteristicMappingReview_unique_sequence" UNIQUE ("mappingId", "sequence")
);

CREATE INDEX "CharacteristicMappingReview_reviewerId_createdAt_idx" ON "CharacteristicMappingReview"("reviewerId", "createdAt");

-- ============================================================================
-- DATA VALIDATION QUERIES
-- Run these after migration to verify schema correctness
-- ============================================================================

-- Check table existence
SELECT name FROM sqlite_master WHERE type='table' AND name IN (
    'CharacteristicSource',
    'Characteristic',
    'CharacteristicMapping',
    'CharacteristicMappingReview'
);

-- Expected: 4 tables

-- Check indexes
SELECT name FROM sqlite_master WHERE type='index' AND tbl_name IN (
    'CharacteristicSource',
    'Characteristic',
    'CharacteristicMapping',
    'CharacteristicMappingReview'
);

-- Expected: 7+ indexes (including auto-created primary key indexes)

-- Check foreign key constraints
PRAGMA foreign_key_list('CharacteristicSource');
PRAGMA foreign_key_list('Characteristic');
PRAGMA foreign_key_list('CharacteristicMapping');
PRAGMA foreign_key_list('CharacteristicMappingReview');

-- ============================================================================
-- ROLLBACK PLAN
-- Execute these statements in reverse order to undo migration
-- ============================================================================

-- DROP TABLE "CharacteristicMappingReview";
-- DROP TABLE "CharacteristicMapping";
-- DROP TABLE "Characteristic";
-- DROP TABLE "CharacteristicSource";

-- ============================================================================
-- NOTES
-- ============================================================================

-- 1. All tables use UUID primary keys for consistency
-- 2. Foreign keys enforce referential integrity
-- 3. ON DELETE CASCADE for child records (source deletion removes characteristics)
-- 4. ON DELETE RESTRICT for user references (preserve audit trail)
-- 5. ON DELETE SET NULL for optional references (uploadedById, drawingCandidateId)
-- 6. Unique constraint prevents duplicate mappings
-- 7. Indexes optimize common queries (workspace lookups, status filtering)
-- 8. JSON metadata field supports extensible characteristic properties
-- 9. Sequential review numbers maintain chronological order
-- 10. All timestamps use CURRENT_TIMESTAMP default

-- ============================================================================
-- BACKUP RECOMMENDATION
-- ============================================================================

-- Before running this migration:
-- 1. Create full database backup:
--    sqlite3 dev-feature.db ".backup backup-before-mapping-$(date +%Y%m%d_%H%M%S).db"
-- 2. Test migration on copy first
-- 3. Verify rollback works
-- 4. Document any data transformations
-- 5. Notify all users of maintenance window

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
