import { Drawing } from './drawing';
import { InspectionSession } from './inspection';

export type SksWorkspaceSection =
  | 'engineering-analysis'
  | 'characteristic-mapping'
  | 'inspection-plan'
  | 'inspection-entry'
  | 'lir-report'
  | 'history';

export interface SksSessionStartRequest {
  drawingId: string;
  name: string;
  partNumber: string;
  partName: string;
  revision: string;
  batchNumber: string;
}

export type SksWorkspaceSession = InspectionSession & {
  drawing: Drawing;
};

export interface SksWorkspaceRecord {
  id: string;
  inspectionSessionId: string;
  registrationSource: string;
  createdAt: string;
  session: SksWorkspaceSession;
}

export type EngineeringReviewDecision = 'ACCEPT' | 'CORRECT' | 'REJECT';

export interface EngineeringCandidateCorrection {
  normalizedParameterName: string;
  value: number | null;
  unit: string | null;
  pageNumber: number;
  viewReference: string;
}

export interface EngineeringAnalysisReview {
  id: string;
  sequence: number;
  decision: EngineeringReviewDecision;
  correction: EngineeringCandidateCorrection | null;
  comment: string | null;
  createdAt: string;
  reviewer: {
    id: string;
    name: string;
  };
}

export interface EngineeringAnalysisCandidate {
  id: string;
  candidateIndex: number;
  originalDimensionText: string;
  normalizedParameterName: string;
  value: number | null;
  unit: string | null;
  pageNumber: number;
  viewReference: string | null;
  viewReferenceSource: string | null;
  location: Record<string, unknown>;
  source: string;
  confidence: number;
  explanation: string;
  reviews: EngineeringAnalysisReview[];
  // LIR (Layout Inspection Report) fields
  serialNumber?: number | null;
  nominalValue?: number | null;
  specificationMin?: number | null;
  specificationMax?: number | null;
  toleranceType?: 'BILATERAL' | 'UNILATERAL_PLUS' | 'UNILATERAL_MINUS' | 'ASYMMETRIC' | 'LIMIT' | 'RANGE' | 'NONE' | null;
  mmr?: string | null; // Measuring instrument (MMR = Means of Measurement and Recording)
  observation1?: number | null;
  observation2?: number | null;
  observation3?: number | null;
  observation4?: number | null;
  observation5?: number | null;
  evaluationStatus?: 'OK' | 'NOT_OK' | 'PARTIAL' | 'PENDING' | null;
  engineerApprovalStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
  engineerApprovedBy?: string | null;
  engineerApprovedAt?: string | null;
  engineerComment?: string | null;
  originalAIExtraction?: string | null;
}

export interface EngineeringAnalysisRunSummary {
  id: string;
  pageNumber: number;
  extractionMode: string;
  createdAt: string;
  candidateCount: number;
  initiatedBy: {
    id: string;
    name: string;
  };
}

export interface EngineeringAnalysisRun extends EngineeringAnalysisRunSummary {
  sksWorkspaceId: string;
  extractionInput: Record<string, unknown>;
  aiOutput: Record<string, unknown>;
  candidates: EngineeringAnalysisCandidate[];
}
