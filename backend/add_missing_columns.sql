-- Add remaining missing columns
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN annotationX REAL;
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN sourceType TEXT DEFAULT 'AI';
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN featureType TEXT;
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN metadata TEXT;
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN isDeleted INTEGER DEFAULT 0;
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP;
