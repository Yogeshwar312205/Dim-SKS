/**
 * Phase 3C: Characteristic Mapping Types
 * Type definitions for characteristic mapping API responses
 */

// ============================================================================
// Enums & Constants
// ============================================================================

export type SourceType = 'NOMENCLATURE' | 'LIR' | 'DRAWING' | 'MANUAL';
export type CharacteristicSourceType = 'NOMENCLATURE' | 'LIR' | 'DRAWING';
export type MappingType =
  | 'DRAWING_TO_NOMENCLATURE'
  | 'NOMENCLATURE_TO_LIR'
  | 'DRAWING_TO_LIR'
  | 'NOMENCLATURE_TO_DRAWING'
  | 'LIR_TO_NOMENCLATURE'
  | 'LIR_TO_DRAWING';

export type MappingStatus = 'UNMAPPED' | 'SUGGESTED' | 'UNCONFIRMED' | 'CONFIRMED' | 'REJECTED';
export type ReviewDecision = 'CONFIRM' | 'REJECT' | 'REQUEST_CLARIFICATION';

// ============================================================================
// User Info
// ============================================================================

export interface UserInfo {
  id: string;
  name: string;
  email?: string;
}

// ============================================================================
// Characteristic Source
// ============================================================================

export interface CharacteristicSource {
  id: string;
  sksWorkspaceId: string;
  sourceType: SourceType;
  documentName: string;
  documentPath: string | null;
  revision: string | null;
  uploadedById: string | null;
  uploadedBy: UserInfo | null;
  createdAt: string;
  _count?: {
    characteristics: number;
  };
  characteristics?: Characteristic[];
}

export interface CharacteristicSourceInput {
  sourceType: SourceType;
  documentName: string;
  documentPath?: string | null;
  revision?: string | null;
}

// ============================================================================
// Linked Engineering Analysis Candidate Summary
// ============================================================================

export interface LinkedCandidateReview {
  id: string;
  sequence: number;
  decision: 'ACCEPT' | 'CORRECT' | 'REJECT';
  correction: string | null;
  comment: string | null;
  createdAt: string;
  reviewer?: UserInfo;
}

export interface LinkedDrawingCandidate {
  id: string;
  originalDimensionText: string;
  normalizedParameterName?: string;
  value?: number | null;
  unit?: string | null;
  pageNumber: number;
  viewReference?: string | null;
  location?: string;
  source?: string;
  confidence?: number;
  explanation?: string;
  reviews?: LinkedCandidateReview[];
}

// ============================================================================
// Characteristic
// ============================================================================

export interface Characteristic {
  id: string;
  sourceId: string;
  sourceType: CharacteristicSourceType;
  characteristicNumber: string | null;
  description: string;
  specification: string | null;
  unit: string | null;
  pageReference: number | null;
  locationReference: string | null;
  drawingCandidateId: string | null;
  metadata: string; // JSON string
  createdById: string;
  createdAt: string;
  source?: {
    id: string;
    sourceType: SourceType;
    documentName: string;
  };
  createdBy?: UserInfo;
  drawingCandidate?: LinkedDrawingCandidate | null;
  _count?: {
    mappingsFrom: number;
    mappingsTo: number;
  };
  mappingsFrom?: CharacteristicMapping[];
  mappingsTo?: CharacteristicMapping[];
}

export interface CharacteristicInput {
  sourceId: string;
  sourceType: CharacteristicSourceType;
  characteristicNumber?: string | null;
  description: string;
  specification?: string | null;
  unit?: string | null;
  pageReference?: number | null;
  locationReference?: string | null;
  drawingCandidateId?: string | null;
  metadata?: Record<string, unknown>;
}

export interface CharacteristicUpdateInput {
  characteristicNumber?: string | null;
  description?: string;
  specification?: string | null;
  unit?: string | null;
  pageReference?: number | null;
  locationReference?: string | null;
  metadata?: Record<string, unknown>;
}

export interface CharacteristicWithMappings extends Characteristic {
  mappingsFrom: CharacteristicMapping[];
  mappingsTo: CharacteristicMapping[];
}

// ============================================================================
// Characteristic Mapping
// ============================================================================

export interface CharacteristicMapping {
  id: string;
  sksWorkspaceId: string;
  fromCharacteristicId: string;
  toCharacteristicId: string;
  mappingType: MappingType;
  status: MappingStatus;
  explanation: string | null;
  createdById: string;
  createdAt: string;
  fromCharacteristic?: Characteristic;
  toCharacteristic?: Characteristic;
  createdBy?: UserInfo;
  reviews?: CharacteristicMappingReview[];
  _count?: {
    reviews: number;
  };
}

export interface CharacteristicMappingInput {
  fromCharacteristicId: string;
  toCharacteristicId: string;
  mappingType: MappingType;
  status?: MappingStatus;
  explanation?: string | null;
}

// ============================================================================
// Mapping Review
// ============================================================================

export interface CharacteristicMappingReview {
  id: string;
  mappingId: string;
  reviewerId: string;
  sequence: number;
  decision: ReviewDecision;
  correction: string | null;
  comment: string | null;
  createdAt: string;
  reviewer?: UserInfo;
}

export interface MappingReviewInput {
  decision: ReviewDecision;
  correction?: string | null;
  comment?: string | null;
}

// ============================================================================
// API Response Types
// ============================================================================

export interface ListCharacteristicSourcesResponse {
  sources: CharacteristicSource[];
}

export interface CreateCharacteristicSourceResponse {
  message: string;
  source: CharacteristicSource;
}

export interface GetCharacteristicSourceResponse {
  source: CharacteristicSource;
}

export interface ListCharacteristicsResponse {
  characteristics: Characteristic[];
}

export interface CreateCharacteristicResponse {
  message: string;
  characteristic: Characteristic;
}

export interface GetCharacteristicResponse {
  characteristic: CharacteristicWithMappings;
}

export interface UpdateCharacteristicResponse {
  message: string;
  characteristic: Characteristic;
}

export interface ListCharacteristicMappingsResponse {
  mappings: CharacteristicMapping[];
}

export interface CreateCharacteristicMappingResponse {
  message: string;
  mapping: CharacteristicMapping;
}

export interface GetCharacteristicMappingResponse {
  mapping: CharacteristicMapping;
}

export interface UpdateCharacteristicMappingResponse {
  message: string;
  mapping: CharacteristicMapping;
}

export interface CreateMappingReviewResponse {
  message: string;
  review: CharacteristicMappingReview;
  mapping: CharacteristicMapping;
}

export interface ListMappingReviewsResponse {
  reviews: CharacteristicMappingReview[];
}

// ============================================================================
// UI Helper Types
// ============================================================================

export interface CharacteristicGroup {
  sourceType: CharacteristicSourceType;
  title: string;
  characteristics: Characteristic[];
}

export interface MappingConnection {
  characteristic: Characteristic;
  mappings: CharacteristicMapping[];
  direction: 'from' | 'to';
}
