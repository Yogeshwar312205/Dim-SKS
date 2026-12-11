-- Phase 3C Soft Delete: Add deletedAt and deletedById to CharacteristicMapping
-- This preserves audit trail history when mappings are deleted
-- Migration Date: 2026-12-10

-- Add soft delete columns
ALTER TABLE CharacteristicMapping ADD COLUMN deletedAt DATETIME;
ALTER TABLE CharacteristicMapping ADD COLUMN deletedById TEXT;

-- Create index on deletedAt for query performance
CREATE INDEX "CharacteristicMapping_deletedAt_idx" ON "CharacteristicMapping"("deletedAt");

-- Note: The unique constraint on (fromCharacteristicId, toCharacteristicId) 
-- remains in place. Soft-deleted mappings still occupy the constraint space,
-- preventing recreation of the same mapping. This is intentional to preserve
-- audit trail integrity.
