export interface InspectionPlan {
  id: string;
  sksWorkspaceId: string;
  title: string;
  planNumber: string;
  revision: string;
  status: 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'REJECTED' | 'SUPERSEDED';
  description?: string;
  createdAt: string;
  createdById: string;
  supersededById?: string;
  items?: InspectionPlanItem[];
  reviews?: InspectionPlanReview[];
  _count?: { items: number };
}

export interface InspectionPlanItem {
  id: string;
  planId: string;
  sequence: number;
  characteristicId?: string;
  mappingId?: string;
  characteristicNumber?: string;
  characteristicName?: string;
  drawingReference?: string;
  nomenclatureReference?: string;
  lirReference?: string;
  specification?: string;
  upperTolerance?: number | null;
  lowerTolerance?: number | null;
  unit?: string;
  measurementMethod?: string;
  instrumentRequirement?: string;
  inspectionType?: string;
  acceptanceCriteria?: string;
  sampleSize?: number;
  remarks?: string;
}

export interface InspectionPlanReview {
  id: string;
  planId: string;
  reviewerId: string;
  action: string;
  comment?: string;
  reviewedAt: string;
}

export interface InspectionExecutionRun {
  id: string;
  sksWorkspaceId: string;
  planId: string;
  plan?: InspectionPlan;
  runNumber: string;
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'COMPLETED';
  inspector?: {
    id: string;
    name: string;
  };
  startedAt: string;
  inspectorId: string;
  submittedAt?: string;
  remarks?: string;
  observations?: InspectionObservation[];
  _count?: { observations: number };
}

export interface InspectionObservation {
  id: string;
  executionRunId: string;
  planItemId: string;
  planItem?: InspectionPlanItem;
  sampleIndex: number;
  actualValue?: string;
  actualNumeric?: number;
  evaluationStatus: 'PASS' | 'FAIL' | 'PENDING' | 'UNRESOLVED_CRITERIA';
  evaluationReason?: string;
  remarks?: string;
  recordedAt: string;
  inspectorId: string;
  inspector?: {
    id: string;
    name: string;
  };
  corrections?: InspectionObservationCorrection[];
}

export interface InspectionObservationCorrection {
  id: string;
  observationId: string;
  correctedValue?: string;
  correctedNumeric?: number;
  correctedStatus: string;
  previousValue?: string;
  previousStatus: string;
  correctionReason: string;
  correctedAt: string;
  correctedById: string;
}

export interface SksLirReport {
  id: string;
  sksWorkspaceId: string;
  planId: string;
  plan?: InspectionPlan;
  executionRunId: string;
  executionRun?: InspectionExecutionRun;
  reportNumber: string;
  status: 'PENDING_TEMPLATE' | 'GENERATED';
  filePath?: string;
  metadata?: string;
  generatedAt: string;
  generatedById: string;
}
