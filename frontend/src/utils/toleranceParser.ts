/**
 * Frontend Tolerance Parser
 * Parses tolerance specifications from dimension text
 * Same logic as backend Python parser, but in TypeScript
 */

export interface ToleranceResult {
  specificationMin: number | null;
  specificationMax: number | null;
  nominalValue: number | null;
  toleranceType: 'BILATERAL' | 'UNILATERAL_PLUS' | 'UNILATERAL_MINUS' | 'ASYMMETRIC' | 'LIMIT' | 'RANGE' | 'NONE' | null;
}

/**
 * Parse tolerance from dimension text
 * Examples:
 * - "70.00 ±0.60" → Min: 69.40, Max: 70.60, Type: BILATERAL
 * - "5.00 +0.30" → Min: 5.00, Max: 5.30, Type: UNILATERAL_PLUS
 * - "∅7.00 -0.36" → Min: 6.64, Max: 7.00, Type: UNILATERAL_MINUS
 * - "10.00/9.78" → Min: 9.78, Max: 10.00, Type: LIMIT
 * - "15°~30°" → Min: 15.0, Max: 30.0, Type: RANGE
 */
export function parseTolerance(text: string): ToleranceResult {
  if (!text || typeof text !== 'string') {
    return { specificationMin: null, specificationMax: null, nominalValue: null, toleranceType: null };
  }

  // Clean text
  const cleaned = text.trim().replace(/∅/g, '');

  // Pattern 1: Bilateral (±)
  const bilateralMatch = cleaned.match(/(\d+\.?\d*)\s*±\s*(\d+\.?\d*)/);
  if (bilateralMatch) {
    const nominal = parseFloat(bilateralMatch[1]);
    const tolerance = parseFloat(bilateralMatch[2]);
    return {
      specificationMin: nominal - tolerance,
      specificationMax: nominal + tolerance,
      nominalValue: nominal,
      toleranceType: 'BILATERAL'
    };
  }

  // Pattern 2: Unilateral Plus (+)
  const unilateralPlusMatch = cleaned.match(/(\d+\.?\d*)\s*\+\s*(\d+\.?\d*)(?:\s*(?:MAX|MIN|mm|in|deg|°))?$/i);
  if (unilateralPlusMatch) {
    const nominal = parseFloat(unilateralPlusMatch[1]);
    const tolerance = parseFloat(unilateralPlusMatch[2]);
    return {
      specificationMin: nominal,
      specificationMax: nominal + tolerance,
      nominalValue: nominal,
      toleranceType: 'UNILATERAL_PLUS'
    };
  }

  // Pattern 3: Unilateral Minus (-)
  const unilateralMinusMatch = cleaned.match(/(\d+\.?\d*)\s*-\s*(\d+\.?\d*)(?:\s*(?:MAX|MIN|mm|in|deg|°))?$/i);
  if (unilateralMinusMatch) {
    const nominal = parseFloat(unilateralMinusMatch[1]);
    const tolerance = parseFloat(unilateralMinusMatch[2]);
    return {
      specificationMin: nominal - tolerance,
      specificationMax: nominal,
      nominalValue: nominal,
      toleranceType: 'UNILATERAL_MINUS'
    };
  }

  // Pattern 4: Asymmetric (+/-)
  const asymmetricMatch = cleaned.match(/(\d+\.?\d*)\s*\+\s*(\d+\.?\d*)\s*\/?\s*-\s*(\d+\.?\d*)/);
  if (asymmetricMatch) {
    const nominal = parseFloat(asymmetricMatch[1]);
    const plusTolerance = parseFloat(asymmetricMatch[2]);
    const minusTolerance = parseFloat(asymmetricMatch[3]);
    return {
      specificationMin: nominal - minusTolerance,
      specificationMax: nominal + plusTolerance,
      nominalValue: nominal,
      toleranceType: 'ASYMMETRIC'
    };
  }

  // Pattern 5: Limit (/)
  const limitMatch = cleaned.match(/(\d+\.?\d*)\s*\/\s*(\d+\.?\d*)/);
  if (limitMatch) {
    const val1 = parseFloat(limitMatch[1]);
    const val2 = parseFloat(limitMatch[2]);
    const min = Math.min(val1, val2);
    const max = Math.max(val1, val2);
    return {
      specificationMin: min,
      specificationMax: max,
      nominalValue: (min + max) / 2,
      toleranceType: 'LIMIT'
    };
  }

  // Pattern 6: Range (~)
  const rangeMatch = cleaned.match(/(\d+\.?\d*)\s*°?\s*~\s*(\d+\.?\d*)\s*°?/);
  if (rangeMatch) {
    const val1 = parseFloat(rangeMatch[1]);
    const val2 = parseFloat(rangeMatch[2]);
    const min = Math.min(val1, val2);
    const max = Math.max(val1, val2);
    return {
      specificationMin: min,
      specificationMax: max,
      nominalValue: (min + max) / 2,
      toleranceType: 'RANGE'
    };
  }

  // Pattern 7: MAX only
  const maxMatch = cleaned.match(/(\d+\.?\d*)\s*MAX/i);
  if (maxMatch) {
    const max = parseFloat(maxMatch[1]);
    return {
      specificationMin: null,
      specificationMax: max,
      nominalValue: max,
      toleranceType: 'UNILATERAL_MINUS'
    };
  }

  // Pattern 8: MIN only
  const minMatch = cleaned.match(/(\d+\.?\d*)\s*MIN/i);
  if (minMatch) {
    const min = parseFloat(minMatch[1]);
    return {
      specificationMin: min,
      specificationMax: null,
      nominalValue: min,
      toleranceType: 'UNILATERAL_PLUS'
    };
  }

  // No tolerance found
  return {
    specificationMin: null,
    specificationMax: null,
    nominalValue: null,
    toleranceType: 'NONE'
  };
}

/**
 * Format tolerance type for display
 */
export function formatToleranceType(type: string | null | undefined): string {
  if (!type || type === 'NONE') return '—';
  return type.replace(/_/g, ' ');
}

/**
 * Get tolerance symbol for display
 */
export function getToleranceSymbol(type: string | null | undefined): string {
  switch (type) {
    case 'BILATERAL': return '±';
    case 'UNILATERAL_PLUS': return '+';
    case 'UNILATERAL_MINUS': return '-';
    case 'ASYMMETRIC': return '+/-';
    case 'LIMIT': return '/';
    case 'RANGE': return '~';
    default: return '';
  }
}
