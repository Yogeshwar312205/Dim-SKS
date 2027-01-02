export const ENGINEERING_PARAMETER_NAMES = [
  'overall_length',
  'linear_length',
  'width_across_flats',
  'width_across_corners',
  'diameter',
  'bearing_diameter',
  'flange_diameter',
  'flange_thickness',
  'head_height',
  'thread_diameter',
  'thread_pitch',
  'thread_length',
  'thread_runout',
  'dog_point_diameter',
  'dog_point_length',
  'radius',
  'angle',
  'unknown'
] as const;

const ENGINEERING_ANALYSIS_ROLES = new Set(['INSPECTOR', 'ENGINEER', 'ADMIN']);
const REVIEW_ROLES = new Set(['ENGINEER', 'ADMIN']);
const DECISIONS = new Set(['ACCEPT', 'CORRECT', 'REJECT']);

export type EngineeringParameterName =
  (typeof ENGINEERING_PARAMETER_NAMES)[number];
export type EngineeringReviewDecision = 'ACCEPT' | 'CORRECT' | 'REJECT';

export interface EngineeringAnalysisCandidateInput {
  originalDimensionText: string;
  normalizedParameterName: EngineeringParameterName;
  value: number | null;
  unit: string | null;
  pageNumber: number;
  viewReference: string;
  viewReferenceSource: string;
  location: Record<string, unknown>;
  source: string;
  confidence: number;
  explanation: string;
  reviewStatus: 'UNVERIFIED';
  // LIR fields - optional, populated from AI tolerance parsing
  nominalValue?: number | null;
  specificationMin?: number | null;
  specificationMax?: number | null;
  toleranceType?: string | null;
  recommendedMeasuringTool?: string | null;  // AI-recommended measuring instrument
  originalAIExtraction?: string | null;
}

export interface EngineeringAnalysisOutput {
  drawingMetadata: Record<string, unknown>;
  pageNumber: number;
  model: string;
  reviewStatus: 'UNVERIFIED';
  items: EngineeringAnalysisCandidateInput[];
  warnings: string[];
  extractionDiagnostics?: unknown;
}

export interface EngineeringCandidateCorrection {
  normalizedParameterName: EngineeringParameterName;
  value: number | null;
  unit: string | null;
  pageNumber: number;
  viewReference: string;
}

export interface EngineeringReviewRequest {
  decision: EngineeringReviewDecision;
  correction?: EngineeringCandidateCorrection;
  comment: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isNullableFiniteNumber(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value));
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function isParameterName(value: unknown): value is EngineeringParameterName {
  return (
    typeof value === 'string' &&
    ENGINEERING_PARAMETER_NAMES.includes(value as EngineeringParameterName)
  );
}

function isAnalysisCandidate(value: unknown): value is EngineeringAnalysisCandidateInput {
  if (!isRecord(value)) return false;
  return (
    typeof value.originalDimensionText === 'string' &&
    isParameterName(value.normalizedParameterName) &&
    isNullableFiniteNumber(value.value) &&
    isNullableString(value.unit) &&
    isPositiveInteger(value.pageNumber) &&
    typeof value.viewReference === 'string' &&
    typeof value.viewReferenceSource === 'string' &&
    isRecord(value.location) &&
    typeof value.source === 'string' &&
    typeof value.confidence === 'number' &&
    Number.isFinite(value.confidence) &&
    value.confidence >= 0 &&
    value.confidence <= 1 &&
    typeof value.explanation === 'string' &&
    value.reviewStatus === 'UNVERIFIED'
  );
}

function isEngineeringAnalysisOutput(
  value: unknown
): value is EngineeringAnalysisOutput {
  return (
    isRecord(value) &&
    Array.isArray(value.items) &&
    value.items.every(isAnalysisCandidate) &&
    isRecord(value.drawingMetadata) &&
    isPositiveInteger(value.pageNumber) &&
    typeof value.model === 'string' &&
    value.reviewStatus === 'UNVERIFIED' &&
    Array.isArray(value.warnings) &&
    value.warnings.every((warning) => typeof warning === 'string')
  );
}

export function parseEngineeringAnalysisOutput(
  value: unknown
): EngineeringAnalysisOutput | null {
  return isEngineeringAnalysisOutput(value) ? value : null;
}

export function canInitiateSksEngineeringAnalysis(role: string): boolean {
  return ENGINEERING_ANALYSIS_ROLES.has(role);
}

export function canReviewEngineeringInterpretation(role: string): boolean {
  return REVIEW_ROLES.has(role);
}

export function parseEngineeringReviewRequest(
  value: unknown
): EngineeringReviewRequest | null {
  if (!isRecord(value)) return null;
  if (Object.keys(value).some((key) => !['decision', 'correction', 'comment'].includes(key))) {
    return null;
  }
  if (typeof value.decision !== 'string' || !DECISIONS.has(value.decision)) {
    return null;
  }

  let comment: string | null = null;
  if (value.comment !== undefined && value.comment !== null) {
    if (typeof value.comment !== 'string' || value.comment.length > 2000) return null;
    comment = value.comment.trim() || null;
  }

  if (value.decision !== 'CORRECT') {
    if (value.correction !== undefined) return null;
    return {
      decision: value.decision as EngineeringReviewDecision,
      comment
    };
  }

  if (!isRecord(value.correction)) return null;
  const correction = value.correction;
  const expectedKeys = [
    'normalizedParameterName',
    'value',
    'unit',
    'pageNumber',
    'viewReference'
  ];
  if (
    Object.keys(correction).length !== expectedKeys.length ||
    expectedKeys.some((key) => !(key in correction)) ||
    Object.keys(correction).some((key) => !expectedKeys.includes(key))
  ) {
    return null;
  }

  if (
    !isParameterName(correction.normalizedParameterName) ||
    !isNullableFiniteNumber(correction.value) ||
    !isNullableString(correction.unit) ||
    !isPositiveInteger(correction.pageNumber) ||
    typeof correction.viewReference !== 'string' ||
    !correction.viewReference.trim()
  ) {
    return null;
  }

  return {
    decision: 'CORRECT',
    correction: {
      normalizedParameterName: correction.normalizedParameterName,
      value: correction.value,
      unit: correction.unit,
      pageNumber: correction.pageNumber,
      viewReference: correction.viewReference.trim()
    },
    comment
  };
}
