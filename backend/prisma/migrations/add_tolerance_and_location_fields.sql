-- Migration: Add Tolerance and Location Fields to EngineeringAnalysisCandidate
-- Purpose: Support comprehensive tolerance representation and improved evidence localization
-- Date: 2024-01-XX
-- Status: DRAFT (DO NOT RUN until reviewed)

-- Add tolerance representation fields
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "nominalValue" REAL;
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "toleranceSymmetric" REAL;
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "toleranceUpper" REAL;
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "toleranceLower" REAL;
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "limitUpper" REAL;
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "limitLower" REAL;
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "rangeMin" REAL;
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "rangeMax" REAL;
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "isMinimumOnly" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "isMaximumOnly" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "toleranceType" TEXT;
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "dimensionType" TEXT;
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "prefix" TEXT;
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "fitClass" TEXT;
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "isReference" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "parseConfidence" REAL;
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "isIncomplete" INTEGER NOT NULL DEFAULT 0;

-- Add expanded location fields (breaking down the JSON "location" field)
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "bboxX0" REAL;
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "bboxY0" REAL;
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "bboxX1" REAL;
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "bboxY1" REAL;
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "normX" REAL;
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "normY" REAL;

-- Add duplicate tracking fields
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "isDuplicateOf" TEXT;
ALTER TABLE "EngineeringAnalysisCandidate" ADD COLUMN "duplicateReason" TEXT;

-- Note: The existing "value" and "location" (TEXT) fields are kept for backward compatibility
-- New code should use the specific tolerance fields and bbox/norm fields instead

-- Data migration: Extract existing "value" into "nominalValue" for backward compatibility
UPDATE "EngineeringAnalysisCandidate" SET "nominalValue" = "value" WHERE "value" IS NOT NULL;

-- Data migration: Try to parse existing "location" JSON into separate fields
-- This is a best-effort migration; some data may not parse correctly
UPDATE "EngineeringAnalysisCandidate"
SET 
  "bboxX0" = CAST(json_extract("location", '$.bbox.x0') AS REAL),
  "bboxY0" = CAST(json_extract("location", '$.bbox.y0') AS REAL),
  "bboxX1" = CAST(json_extract("location", '$.bbox.x1') AS REAL),
  "bboxY1" = CAST(json_extract("location", '$.bbox.y1') AS REAL),
  "normX" = CAST(json_extract("location", '$.normX') AS REAL),
  "normY" = CAST(json_extract("location", '$.normY') AS REAL)
WHERE "location" IS NOT NULL AND "location" != '';

-- Create index for duplicate lookup
CREATE INDEX IF NOT EXISTS "EngineeringAnalysisCandidate_isDuplicateOf_idx" ON "EngineeringAnalysisCandidate"("isDuplicateOf");

-- Validation: Count rows with new fields populated
-- Expected: nominalValue should equal count of existing "value" entries
SELECT 
  COUNT(*) as total_candidates,
  COUNT("value") as has_value,
  COUNT("nominalValue") as has_nominalValue,
  COUNT("bboxX0") as has_bbox,
  COUNT("normX") as has_norm
FROM "EngineeringAnalysisCandidate";
