-- Add missing columns to EngineeringAnalysisCandidate table
-- Check which columns already exist first

-- Add canvas position fields
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN annotationX REAL;
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN annotationY REAL;
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN leaderX REAL;
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN leaderY REAL;

-- Add source type (default to 'AI' for existing records)
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN sourceType TEXT DEFAULT 'AI';

-- Add feature type
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN featureType TEXT;

-- Add metadata JSON field
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN metadata TEXT;

-- Add soft delete fields
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN isDeleted INTEGER DEFAULT 0;
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN deletedAt DATETIME;
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN deletedById TEXT;

-- Add updatedAt with default timestamp for existing rows
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP;
