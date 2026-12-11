import type {
  Characteristic,
  CharacteristicMapping,
  CharacteristicSourceType,
  MappingStatus,
  MappingType
} from '../types/characteristicMapping';
import type { EngineeringAnalysisCandidate } from '../types/sksInspection';

export type CharacteristicMappingFilter = 'ALL' | 'MAPPED' | 'UNMAPPED';
export type DerivedCharacteristicStatus =
  | 'confirmed'
  | 'unconfirmed'
  | 'suggested'
  | 'rejected'
  | 'unmapped';

export interface PlannedMappingPair {
  from: Characteristic;
  to: Characteristic;
  mappingType: MappingType;
  alreadyExists: boolean;
}

export interface BatchMappingPlan {
  valid: boolean;
  reason?: string;
  relationshipLabel?: '1-to-1' | '1-to-many' | 'many-to-1';
  fromGroup: Characteristic[];
  toGroup: Characteristic[];
  pairs: PlannedMappingPair[];
  newPairsCount: number;
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as { response?: { data?: { error?: string } } }).response;
    if (response?.data?.error) {
      return response.data.error;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export function determineMappingType(
  fromSourceType: CharacteristicSourceType,
  toSourceType: CharacteristicSourceType
): MappingType | null {
  const key = `${fromSourceType}->${toSourceType}`;
  const map: Record<string, MappingType> = {
    'DRAWING->NOMENCLATURE': 'DRAWING_TO_NOMENCLATURE',
    'NOMENCLATURE->DRAWING': 'NOMENCLATURE_TO_DRAWING',
    'NOMENCLATURE->LIR': 'NOMENCLATURE_TO_LIR',
    'LIR->NOMENCLATURE': 'LIR_TO_NOMENCLATURE',
    'DRAWING->LIR': 'DRAWING_TO_LIR',
    'LIR->DRAWING': 'LIR_TO_DRAWING'
  };
  return map[key] || null;
}

export function getCharacteristicMappings(
  charId: string,
  mappings: CharacteristicMapping[]
): CharacteristicMapping[] {
  return mappings.filter(
    (m) => m.fromCharacteristicId === charId || m.toCharacteristicId === charId
  );
}

export function getCharacteristicMappingStatus(
  charId: string,
  mappings: CharacteristicMapping[]
): DerivedCharacteristicStatus {
  const related = getCharacteristicMappings(charId, mappings);
  if (related.length === 0) return 'unmapped';

  if (related.some((m) => m.status === 'CONFIRMED')) return 'confirmed';
  if (related.some((m) => m.status === 'UNCONFIRMED')) return 'unconfirmed';
  if (related.some((m) => m.status === 'SUGGESTED')) return 'suggested';
  if (related.some((m) => m.status === 'REJECTED')) return 'rejected';
  return 'unmapped';
}

export function filterCharacteristics(
  characteristics: Characteristic[],
  mappings: CharacteristicMapping[],
  mappingFilter: CharacteristicMappingFilter,
  searchQuery: string
): Characteristic[] {
  const q = searchQuery.trim().toLowerCase();

  return characteristics.filter((char) => {
    const relatedCount = getCharacteristicMappings(char.id, mappings).length;
    if (mappingFilter === 'MAPPED' && relatedCount === 0) return false;
    if (mappingFilter === 'UNMAPPED' && relatedCount > 0) return false;

    if (!q) return true;
    const fields = [
      char.characteristicNumber || '',
      char.description || '',
      char.specification || '',
      char.unit || '',
      char.locationReference || '',
      char.source?.documentName || '',
      char.drawingCandidate?.originalDimensionText || '',
      char.drawingCandidate?.normalizedParameterName || ''
    ];
    return fields.some((f) => f.toLowerCase().includes(q));
  });
}

export function buildBatchMappingPlan(
  selectedChars: Characteristic[],
  existingMappings: CharacteristicMapping[],
  swapDirection = false
): BatchMappingPlan {
  if (selectedChars.length < 2) {
    return {
      valid: false,
      reason: 'Select at least 2 characteristics across two columns to create a mapping.',
      fromGroup: [],
      toGroup: [],
      pairs: [],
      newPairsCount: 0
    };
  }

  const byType = new Map<CharacteristicSourceType, Characteristic[]>();
  for (const ch of selectedChars) {
    const arr = byType.get(ch.sourceType) || [];
    arr.push(ch);
    byType.set(ch.sourceType, arr);
  }

  if (byType.size !== 2) {
    return {
      valid: false,
      reason:
        'Select characteristics from exactly two different source types (e.g., Drawing + Nomenclature, or Nomenclature + LIR).',
      fromGroup: [],
      toGroup: [],
      pairs: [],
      newPairsCount: 0
    };
  }

  const groups = Array.from(byType.values());
  let groupA = groups[0];
  let groupB = groups[1];

  if (groupA.length > 1 && groupB.length > 1) {
    return {
      valid: false,
      reason:
        'One side must have a single anchor characteristic (supports 1-to-1, 1-to-many, or many-to-1).',
      fromGroup: [],
      toGroup: [],
      pairs: [],
      newPairsCount: 0
    };
  }

  // Order naturally: DRAWING -> NOMENCLATURE -> LIR unless swapped
  const order: Record<CharacteristicSourceType, number> = {
    DRAWING: 0,
    NOMENCLATURE: 1,
    LIR: 2
  };
  if (order[groupA[0].sourceType] > order[groupB[0].sourceType]) {
    [groupA, groupB] = [groupB, groupA];
  }

  const fromGroup = swapDirection ? groupB : groupA;
  const toGroup = swapDirection ? groupA : groupB;

  const relationshipLabel: '1-to-1' | '1-to-many' | 'many-to-1' =
    fromGroup.length === 1 && toGroup.length === 1
      ? '1-to-1'
      : fromGroup.length === 1
      ? '1-to-many'
      : 'many-to-1';

  const existingPairKeys = new Set(
    existingMappings.map((m) => `${m.fromCharacteristicId}->${m.toCharacteristicId}`)
  );

  const pairs: PlannedMappingPair[] = [];
  for (const from of fromGroup) {
    for (const to of toGroup) {
      const mappingType = determineMappingType(from.sourceType, to.sourceType);
      if (!mappingType) continue;
      pairs.push({
        from,
        to,
        mappingType,
        alreadyExists: existingPairKeys.has(`${from.id}->${to.id}`)
      });
    }
  }

  return {
    valid: pairs.length > 0,
    relationshipLabel,
    fromGroup,
    toGroup,
    pairs,
    newPairsCount: pairs.filter((p) => !p.alreadyExists).length
  };
}

export function getCandidateEngineeringSummary(candidate: EngineeringAnalysisCandidate) {
  const latestReview = candidate.reviews[0] || null;
  const correctionReview = candidate.reviews.find(
    (r) => r.decision === 'CORRECT' && r.correction
  );
  const correction = correctionReview?.correction || null;

  return {
    reviewStatus: latestReview?.decision || 'UNVERIFIED',
    parameterName: (correction?.normalizedParameterName || candidate.normalizedParameterName).replace(
      /_/g,
      ' '
    ),
    value: correction ? correction.value : candidate.value,
    unit: correction ? correction.unit : candidate.unit,
    pageNumber: correction ? correction.pageNumber : candidate.pageNumber,
    viewReference: correction ? correction.viewReference : candidate.viewReference,
    hasHumanCorrection: Boolean(correction)
  };
}

export function parseCandidateReviewCorrection(raw: string | null | undefined): {
  normalizedParameterName?: string;
  value?: number | null;
  unit?: string | null;
  pageNumber?: number;
  viewReference?: string;
} | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : null;
  } catch {
    return null;
  }
}

export function parseLocationEvidence(raw: unknown): Record<string, unknown> | null {
  if (!raw) return null;
  if (typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, unknown>;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return typeof parsed === 'object' && parsed !== null ? parsed : null;
    } catch {
      return null;
    }
  }
  return null;
}

export const ALL_MAPPING_STATUSES: MappingStatus[] = [
  'SUGGESTED',
  'UNCONFIRMED',
  'CONFIRMED',
  'REJECTED'
];
