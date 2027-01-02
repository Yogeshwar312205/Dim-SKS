-- Migration: Add Layout Inspection Report (LIR) fields
-- Phase 1: Enhance EngineeringAnalysisCandidate with LIR-specific fields

-- Add LIR specification fields
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN serialNumber INTEGER;
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN specificationMin REAL;
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN specificationMax REAL;
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN nominalValue REAL;
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN toleranceType TEXT;

-- Add MMR (Measuring instrument)
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN mmr TEXT;

-- Add observation fields (actual measurements)
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN observation1 REAL;
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN observation2 REAL;
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN observation3 REAL;
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN observation4 REAL;
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN observation5 REAL;

-- Add evaluation and approval fields
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN evaluationStatus TEXT DEFAULT 'PENDING';
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN engineerApprovalStatus TEXT DEFAULT 'PENDING';
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN engineerApprovedBy TEXT;
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN engineerApprovedAt DATETIME;
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN engineerComment TEXT;

-- Add original AI extraction preservation
ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN originalAIExtraction TEXT;

-- Create indexes for new fields
CREATE INDEX IF NOT EXISTS idx_candidate_engineer_approval ON EngineeringAnalysisCandidate(engineerApprovalStatus);
CREATE INDEX IF NOT EXISTS idx_candidate_evaluation ON EngineeringAnalysisCandidate(evaluationStatus);

-- Phase 2: Create LayoutInspectionReport table
CREATE TABLE IF NOT EXISTS LayoutInspectionReport (
  id TEXT PRIMARY KEY,
  sksWorkspaceId TEXT NOT NULL,
  analysisRunId TEXT,
  reportNumber TEXT NOT NULL UNIQUE,
  inspectionDate DATETIME NOT NULL,
  customerName TEXT,
  partDescription TEXT,
  partNumber TEXT,
  lotBatchNumber TEXT,
  sksDrawingNumber TEXT,
  sksDrawingRevision TEXT,
  customerDrawingRevision TEXT,
  inspectorId TEXT NOT NULL,
  engineerId TEXT,
  approvalStatus TEXT DEFAULT 'DRAFT',
  approvedAt DATETIME,
  approvalComment TEXT,
  pdfFilePath TEXT,
  excelFilePath TEXT,
  metadata TEXT,
  createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (sksWorkspaceId) REFERENCES SksWorkspace(id) ON DELETE CASCADE,
  FOREIGN KEY (analysisRunId) REFERENCES EngineeringAnalysisRun(id) ON DELETE SET NULL,
  FOREIGN KEY (inspectorId) REFERENCES User(id) ON DELETE RESTRICT,
  FOREIGN KEY (engineerId) REFERENCES User(id) ON DELETE SET NULL
);

-- Create indexes for LayoutInspectionReport
CREATE INDEX IF NOT EXISTS idx_lir_workspace ON LayoutInspectionReport(sksWorkspaceId, inspectionDate);
CREATE INDEX IF NOT EXISTS idx_lir_approval_status ON LayoutInspectionReport(approvalStatus);
CREATE INDEX IF NOT EXISTS idx_lir_inspector ON LayoutInspectionReport(inspectorId);
CREATE INDEX IF NOT EXISTS idx_lir_engineer ON LayoutInspectionReport(engineerId);

-- Phase 3: Create LayoutInspectionReportCharacteristic junction table
CREATE TABLE IF NOT EXISTS LayoutInspectionReportCharacteristic (
  id TEXT PRIMARY KEY,
  reportId TEXT NOT NULL,
  candidateId TEXT NOT NULL,
  serialNumber INTEGER NOT NULL,
  includeInReport INTEGER DEFAULT 1,
  createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (reportId) REFERENCES LayoutInspectionReport(id) ON DELETE CASCADE,
  FOREIGN KEY (candidateId) REFERENCES EngineeringAnalysisCandidate(id) ON DELETE RESTRICT,
  UNIQUE(reportId, candidateId)
);

-- Create indexes for junction table
CREATE INDEX IF NOT EXISTS idx_lir_char_report ON LayoutInspectionReportCharacteristic(reportId, serialNumber);

-- Phase 4: Create trigger to auto-update updatedAt on LayoutInspectionReport
CREATE TRIGGER IF NOT EXISTS update_lir_timestamp 
AFTER UPDATE ON LayoutInspectionReport
FOR EACH ROW
BEGIN
  UPDATE LayoutInspectionReport 
  SET updatedAt = CURRENT_TIMESTAMP 
  WHERE id = NEW.id;
END;
