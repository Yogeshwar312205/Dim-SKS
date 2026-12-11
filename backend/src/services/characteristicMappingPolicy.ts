/**
 * Phase 3C: Characteristic Mapping Authorization Policy
 * 
 * This module enforces authorization rules for characteristic mapping operations:
 * - Source document management (nomenclature, LIR, manual entries)
 * - Characteristic creation and editing
 * - Mapping creation and management
 * - Mapping review and approval
 * 
 * Design Requirements:
 * - Only ENGINEER and ADMIN roles can approve/reject mappings
 * - INSPECTOR can create mappings but not approve them
 * - All roles can view mappings within their workspace
 * - Creators can delete their own unconfirmed mappings
 * - Only ADMIN can delete confirmed mappings
 */

// ============================================================================
// Role Definitions
// ============================================================================

const CHARACTERISTIC_CREATE_ROLES = new Set(['INSPECTOR', 'ENGINEER', 'ADMIN']);
const CHARACTERISTIC_UPDATE_ROLES = new Set(['ENGINEER', 'ADMIN']);
const MAPPING_CREATE_ROLES = new Set(['INSPECTOR', 'ENGINEER', 'ADMIN']);
const MAPPING_UPDATE_ROLES = new Set(['ENGINEER', 'ADMIN']);
const MAPPING_REVIEW_ROLES = new Set(['ENGINEER', 'ADMIN']);
const MAPPING_DELETE_ADMIN_ONLY = new Set(['ADMIN']);

// ============================================================================
// Type Definitions
// ============================================================================

export const SOURCE_TYPES = ['NOMENCLATURE', 'LIR', 'DRAWING', 'MANUAL'] as const;
export const CHARACTERISTIC_SOURCE_TYPES = ['NOMENCLATURE', 'LIR', 'DRAWING'] as const;
export const MAPPING_TYPES = [
  'DRAWING_TO_NOMENCLATURE',
  'NOMENCLATURE_TO_LIR',
  'DRAWING_TO_LIR',
  'NOMENCLATURE_TO_DRAWING',
  'LIR_TO_NOMENCLATURE',
  'LIR_TO_DRAWING'
] as const;
export const MAPPING_STATUSES = [
  'UNMAPPED',
  'SUGGESTED',
  'UNCONFIRMED',
  'CONFIRMED',
  'REJECTED'
] as const;
export const REVIEW_DECISIONS = ['CONFIRM', 'REJECT', 'REQUEST_CLARIFICATION'] as const;

export type SourceType = (typeof SOURCE_TYPES)[number];
export type CharacteristicSourceType = (typeof CHARACTERISTIC_SOURCE_TYPES)[number];
export type MappingType = (typeof MAPPING_TYPES)[number];
export type MappingStatus = (typeof MAPPING_STATUSES)[number];
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number];

// ============================================================================
// Input Validation Types
// ============================================================================

export interface CharacteristicSourceInput {
  sourceType: SourceType;
  documentName: string;
  documentPath?: string | null;
  revision?: string | null;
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

export interface CharacteristicMappingInput {
  fromCharacteristicId: string;
  toCharacteristicId: string;
  mappingType: MappingType;
  status?: MappingStatus;
  explanation?: string | null;
}

export interface MappingReviewInput {
  decision: ReviewDecision;
  correction?: string | null;
  comment?: string | null;
}

// ============================================================================
// Validation Helpers
// ============================================================================

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function isNullablePositiveInteger(value: unknown): value is number | null {
  return value === null || isPositiveInteger(value);
}

function isUUID(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(value);
}

function isSourceType(value: unknown): value is SourceType {
  return typeof value === 'string' && SOURCE_TYPES.includes(value as SourceType);
}

function isCharacteristicSourceType(value: unknown): value is CharacteristicSourceType {
  return (
    typeof value === 'string' &&
    CHARACTERISTIC_SOURCE_TYPES.includes(value as CharacteristicSourceType)
  );
}

function isMappingType(value: unknown): value is MappingType {
  return typeof value === 'string' && MAPPING_TYPES.includes(value as MappingType);
}

function isMappingStatus(value: unknown): value is MappingStatus {
  return typeof value === 'string' && MAPPING_STATUSES.includes(value as MappingStatus);
}

function isReviewDecision(value: unknown): value is ReviewDecision {
  return typeof value === 'string' && REVIEW_DECISIONS.includes(value as ReviewDecision);
}

// ============================================================================
// Input Parsing and Validation
// ============================================================================

export function parseCharacteristicSourceInput(
  value: unknown
): CharacteristicSourceInput | null {
  if (!isRecord(value)) return null;

  const { sourceType, documentName, documentPath, revision } = value;

  if (!isSourceType(sourceType)) return null;
  if (!isNonEmptyString(documentName)) return null;
  if (documentPath !== undefined && !isNullableString(documentPath)) return null;
  if (revision !== undefined && !isNullableString(revision)) return null;

  return {
    sourceType,
    documentName: documentName.trim(),
    documentPath: documentPath === null ? null : documentPath?.trim() || null,
    revision: revision === null ? null : revision?.trim() || null
  };
}

export function parseCharacteristicInput(value: unknown): CharacteristicInput | null {
  if (!isRecord(value)) return null;

  const {
    sourceId,
    sourceType,
    characteristicNumber,
    description,
    specification,
    unit,
    pageReference,
    locationReference,
    drawingCandidateId,
    metadata
  } = value;

  if (!isUUID(sourceId)) return null;
  if (!isCharacteristicSourceType(sourceType)) return null;
  if (characteristicNumber !== undefined && !isNullableString(characteristicNumber))
    return null;
  if (!isNonEmptyString(description)) return null;
  if (specification !== undefined && !isNullableString(specification)) return null;
  if (unit !== undefined && !isNullableString(unit)) return null;
  if (pageReference !== undefined && !isNullablePositiveInteger(pageReference)) return null;
  if (locationReference !== undefined && !isNullableString(locationReference)) return null;
  if (drawingCandidateId !== undefined && drawingCandidateId !== null) {
    if (!isUUID(drawingCandidateId)) return null;
  }
  if (metadata !== undefined && metadata !== null && !isRecord(metadata)) return null;

  return {
    sourceId,
    sourceType,
    characteristicNumber:
      characteristicNumber === null ? null : characteristicNumber?.trim() || null,
    description: description.trim(),
    specification: specification === null ? null : specification?.trim() || null,
    unit: unit === null ? null : unit?.trim() || null,
    pageReference: pageReference ?? null,
    locationReference: locationReference === null ? null : locationReference?.trim() || null,
    drawingCandidateId: drawingCandidateId || null,
    metadata: metadata || {}
  };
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

export function parseCharacteristicUpdateInput(
  value: unknown
): CharacteristicUpdateInput | null {
  if (!isRecord(value)) return null;

  const {
    characteristicNumber,
    description,
    specification,
    unit,
    pageReference,
    locationReference,
    metadata
  } = value;

  const result: CharacteristicUpdateInput = {};

  if (characteristicNumber !== undefined) {
    if (!isNullableString(characteristicNumber)) return null;
    result.characteristicNumber =
      characteristicNumber === null ? null : characteristicNumber.trim() || null;
  }
  if (description !== undefined) {
    if (!isNonEmptyString(description)) return null;
    result.description = description.trim();
  }
  if (specification !== undefined) {
    if (!isNullableString(specification)) return null;
    result.specification = specification === null ? null : specification.trim() || null;
  }
  if (unit !== undefined) {
    if (!isNullableString(unit)) return null;
    result.unit = unit === null ? null : unit.trim() || null;
  }
  if (pageReference !== undefined) {
    if (!isNullablePositiveInteger(pageReference)) return null;
    result.pageReference = pageReference;
  }
  if (locationReference !== undefined) {
    if (!isNullableString(locationReference)) return null;
    result.locationReference =
      locationReference === null ? null : locationReference.trim() || null;
  }
  if (metadata !== undefined) {
    if (!isRecord(metadata)) return null;
    result.metadata = metadata;
  }

  return Object.keys(result).length > 0 ? result : null;
}

export function parseCharacteristicMappingInput(
  value: unknown
): CharacteristicMappingInput | null {
  if (!isRecord(value)) return null;

  const {
    fromCharacteristicId,
    toCharacteristicId,
    mappingType,
    status,
    explanation
  } = value;

  if (!isUUID(fromCharacteristicId)) return null;
  if (!isUUID(toCharacteristicId)) return null;
  if (fromCharacteristicId === toCharacteristicId) {
    return null; // Prevent self-mapping
  }
  if (!isMappingType(mappingType)) return null;
  if (status !== undefined && !isMappingStatus(status)) return null;
  if (explanation !== undefined && !isNullableString(explanation)) return null;

  return {
    fromCharacteristicId,
    toCharacteristicId,
    mappingType,
    status: status || 'UNCONFIRMED',
    explanation: explanation === null ? null : explanation?.trim() || null
  };
}

export function parseMappingReviewInput(value: unknown): MappingReviewInput | null {
  if (!isRecord(value)) return null;

  const { decision, correction, comment } = value;

  if (!isReviewDecision(decision)) return null;
  if (correction !== undefined && !isNullableString(correction)) return null;
  if (comment !== undefined && !isNullableString(comment)) return null;

  // Limit comment/correction length to prevent abuse
  if (typeof correction === 'string' && correction.length > 2000) return null;
  if (typeof comment === 'string' && comment.length > 2000) return null;

  return {
    decision,
    correction: correction === null ? null : correction?.trim() || null,
    comment: comment === null ? null : comment?.trim() || null
  };
}

// ============================================================================
// Authorization Functions
// ============================================================================

export function canCreateCharacteristic(role: string): boolean {
  return CHARACTERISTIC_CREATE_ROLES.has(role);
}

export function canUpdateCharacteristic(role: string, isCreator: boolean): boolean {
  if (CHARACTERISTIC_UPDATE_ROLES.has(role)) return true;
  return isCreator; // Creator can always update their own
}

export function canDeleteCharacteristic(role: string, isCreator: boolean): boolean {
  if (role === 'ADMIN') return true;
  return isCreator; // Creator can delete if no mappings exist
}

export function canCreateMapping(role: string): boolean {
  return MAPPING_CREATE_ROLES.has(role);
}

export function canUpdateMapping(role: string): boolean {
  return MAPPING_UPDATE_ROLES.has(role);
}

export function canDeleteMapping(
  role: string,
  isCreator: boolean,
  mappingStatus: MappingStatus
): boolean {
  // ADMIN can always delete
  if (MAPPING_DELETE_ADMIN_ONLY.has(role)) return true;

  // Creator can delete their own unconfirmed mappings
  if (isCreator && mappingStatus !== 'CONFIRMED') return true;

  return false;
}

export function canReviewMapping(role: string): boolean {
  return MAPPING_REVIEW_ROLES.has(role);
}

export function canViewCharacteristics(role: string): boolean {
  // All authenticated users with workspace access can view
  return ['INSPECTOR', 'ENGINEER', 'ADMIN', 'VIEWER'].includes(role);
}

// ============================================================================
// Business Logic Validation
// ============================================================================

/**
 * Validate that the mapping type matches the characteristic source types
 */
export function validateMappingTypeMatchesCharacteristics(
  mappingType: MappingType,
  fromSourceType: CharacteristicSourceType,
  toSourceType: CharacteristicSourceType
): boolean {
  const validCombinations: Record<MappingType, [CharacteristicSourceType, CharacteristicSourceType][]> = {
    DRAWING_TO_NOMENCLATURE: [['DRAWING', 'NOMENCLATURE']],
    NOMENCLATURE_TO_LIR: [['NOMENCLATURE', 'LIR']],
    DRAWING_TO_LIR: [['DRAWING', 'LIR']],
    NOMENCLATURE_TO_DRAWING: [['NOMENCLATURE', 'DRAWING']],
    LIR_TO_NOMENCLATURE: [['LIR', 'NOMENCLATURE']],
    LIR_TO_DRAWING: [['LIR', 'DRAWING']]
  };

  const valid = validCombinations[mappingType];
  if (!valid) return false;

  return valid.some(
    ([from, to]) => from === fromSourceType && to === toSourceType
  );
}

/**
 * Determine mapping type from source types
 */
export function determineMappingType(
  fromSourceType: CharacteristicSourceType,
  toSourceType: CharacteristicSourceType
): MappingType | null {
  const typeMap: Record<string, MappingType> = {
    'DRAWING-NOMENCLATURE': 'DRAWING_TO_NOMENCLATURE',
    'NOMENCLATURE-LIR': 'NOMENCLATURE_TO_LIR',
    'DRAWING-LIR': 'DRAWING_TO_LIR',
    'NOMENCLATURE-DRAWING': 'NOMENCLATURE_TO_DRAWING',
    'LIR-NOMENCLATURE': 'LIR_TO_NOMENCLATURE',
    'LIR-DRAWING': 'LIR_TO_DRAWING'
  };

  const key = `${fromSourceType}-${toSourceType}`;
  return typeMap[key] || null;
}

/**
 * Check if a mapping review would change the mapping status
 */
export function determineNewMappingStatus(
  currentStatus: MappingStatus,
  reviewDecision: ReviewDecision
): MappingStatus {
  if (reviewDecision === 'CONFIRM') return 'CONFIRMED';
  if (reviewDecision === 'REJECT') return 'REJECTED';
  // REQUEST_CLARIFICATION keeps current status
  return currentStatus;
}
