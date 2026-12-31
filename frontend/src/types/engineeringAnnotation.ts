/**
 * Engineering Annotation Type
 * 
 * Represents a visual annotation for an AI-detected engineering characteristic
 * in the SKS Engineering Analysis drawing view. Similar to Balloon but with
 * engineering-specific properties.
 */

export interface EngineeringAnnotation {
  // Identity
  id: string;
  candidateId: string;
  pageNumber: number;
  
  // Visual position (like balloon)
  normX: number;  // 0-1 normalized X position on page
  normY: number;  // 0-1 normalized Y position on page
  
  // Leader line (points to actual detection location)
  leaderStartX?: number;  // Target point on drawing (normalized)
  leaderStartY?: number;
  
  // Candidate data
  originalText: string;        // e.g., "∅20.80 MAX."
  parameterName: string;       // e.g., "diameter", "thread_pitch"
  nominalValue: number;        // Numeric value
  unit: string;                // e.g., "mm", "in", "deg"
  confidence: number;          // 0-1 AI confidence score
  
  // Review status
  reviewDecision: 'ACCEPT' | 'CORRECT' | 'REJECT' | 'PENDING';
  
  // Visual properties
  index: number;               // Display number (1, 2, 3...)
  
  // Bounding box (AI detection location)
  bbox: {
    x0: number;  // Normalized coordinates
    y0: number;
    x1: number;
    y1: number;
  };
  
  // Optional metadata
  viewReference?: string;      // e.g., "FRONT_VIEW", "SECTION_A"
  featureType?: string;        // e.g., "HOLE", "THREAD", "CHAMFER"
}

/**
 * Status-based color scheme for annotations
 */
export interface AnnotationColors {
  fill: string;
  border: string;
  text: string;
}

/**
 * Get colors based on review decision status
 */
export function getAnnotationColors(decision: string): AnnotationColors {
  switch (decision) {
    case 'ACCEPT':
      return {
        fill: '#dcfce7',      // Green-50
        border: '#22c55e',    // Green-500
        text: '#166534'       // Green-800
      };
    case 'CORRECT':
      return {
        fill: '#fed7aa',      // Orange-200
        border: '#fb923c',    // Orange-400
        text: '#9a3412'       // Orange-900
      };
    case 'REJECT':
      return {
        fill: '#fee2e2',      // Red-100
        border: '#ef4444',    // Red-500
        text: '#991b1b'       // Red-800
      };
    default: // PENDING
      return {
        fill: '#e5e7eb',      // Gray-200
        border: '#9ca3af',    // Gray-400
        text: '#374151'       // Gray-700
      };
  }
}

/**
 * Correction data structure
 */
export interface EngineeringCandidateCorrection {
  normalizedParameterName: string;
  value: number | null;
  unit: string | null;
  pageNumber: number;
  viewReference: string;
}

/**
 * Convert EngineeringAnalysisCandidate to EngineeringAnnotation
 */
export interface EngineeringAnalysisCandidate {
  id: string;
  originalDimensionText: string;
  normalizedParameterName: string;
  value?: number | null;
  nominalValue?: number;
  unit: string;
  confidence: number;
  pageNumber: number;
  location: {
    normX: number;
    normY: number;
    bbox: {
      x0: number;
      y0: number;
      x1: number;
      y1: number;
    };
  };
  viewReference?: string;
  featureType?: string;
  reviews: Array<{
    decision: 'ACCEPT' | 'CORRECT' | 'REJECT';
    correction?: EngineeringCandidateCorrection | null;
  }>;
}

export function candidateToAnnotation(
  candidate: EngineeringAnalysisCandidate,
  index: number
): EngineeringAnnotation {
  const bbox = candidate.location.bbox;
  
  // Check if there's a correction in the reviews
  const latestCorrection = candidate.reviews.find(
    (review) => review.decision === 'CORRECT' && review.correction
  )?.correction;
  
  // Use corrected values if available, otherwise use original candidate values
  const displayValue = latestCorrection?.value !== undefined && latestCorrection?.value !== null
    ? latestCorrection.value
    : (candidate.value ?? candidate.nominalValue ?? 0);
  
  const displayUnit = latestCorrection?.unit || candidate.unit || '';
  
  const displayParameterName = latestCorrection?.normalizedParameterName 
    || candidate.normalizedParameterName;
  
  // Calculate center of detection bounding box for leader line target
  const leaderTargetX = bbox.x0 + (bbox.x1 - bbox.x0) / 2;
  const leaderTargetY = bbox.y0 + (bbox.y1 - bbox.y0) / 2;
  
  // Position annotation slightly offset from detection center
  // This prevents annotation from covering the detected text
  const annotationOffsetX = (bbox.x1 - bbox.x0) > 0.05 ? 0.08 : 0.05;
  const annotationOffsetY = (bbox.y1 - bbox.y0) > 0.05 ? 0.08 : 0.05;
  
  return {
    id: candidate.id,
    candidateId: candidate.id,
    pageNumber: candidate.pageNumber,
    
    // Position annotation offset from detection
    normX: Math.min(0.95, candidate.location.normX + annotationOffsetX),
    normY: Math.max(0.05, candidate.location.normY - annotationOffsetY),
    
    // Leader points to detection center
    leaderStartX: leaderTargetX,
    leaderStartY: leaderTargetY,
    
    originalText: candidate.originalDimensionText,
    parameterName: displayParameterName.replace(/_/g, ' '),
    nominalValue: displayValue,
    unit: displayUnit,
    confidence: candidate.confidence,
    
    reviewDecision: candidate.reviews[0]?.decision || 'PENDING',
    
    index,
    bbox,
    
    viewReference: latestCorrection?.viewReference || candidate.viewReference,
    featureType: candidate.featureType
  };
}
