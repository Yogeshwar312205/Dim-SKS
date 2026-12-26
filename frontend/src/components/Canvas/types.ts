/**
 * Shared Canvas Types
 * 
 * Common types used by both Inspection (balloon mode) and
 * SKS Engineering Analysis (annotation mode) canvas overlays.
 */

import { Balloon } from '../../types/balloon';
import { EngineeringAnnotation } from '../../types/engineeringAnnotation';

/**
 * Canvas operation mode
 */
export type CanvasMode = 'balloon' | 'annotation';

/**
 * Canvas item can be either a balloon or an annotation
 */
export type CanvasItem = Balloon | EngineeringAnnotation;

/**
 * Type guard to check if item is a Balloon
 */
export function isBalloon(item: CanvasItem): item is Balloon {
  return 'balloonNumber' in item && 'characteristicId' in item;
}

/**
 * Type guard to check if item is an EngineeringAnnotation
 */
export function isAnnotation(item: CanvasItem): item is EngineeringAnnotation {
  return 'candidateId' in item && 'parameterName' in item;
}

/**
 * Common properties shared by both balloons and annotations
 */
export interface CommonItemProps {
  id: string;
  normX: number;
  normY: number;
  leaderStartX?: number | null;
  leaderStartY?: number | null;
  pageNumber: number;
}

/**
 * Extract common properties from canvas item
 */
export function getCommonProps(item: CanvasItem): CommonItemProps {
  if (isBalloon(item)) {
    // Balloon uses x, y instead of normX, normY
    return {
      id: item.id,
      normX: item.x,
      normY: item.y,
      leaderStartX: item.leaderStartX,
      leaderStartY: item.leaderStartY,
      pageNumber: item.pageNumber
    };
  } else {
    // EngineeringAnnotation uses normX, normY
    return {
      id: item.id,
      normX: item.normX,
      normY: item.normY,
      leaderStartX: item.leaderStartX,
      leaderStartY: item.leaderStartY,
      pageNumber: item.pageNumber
    };
  }
}

/**
 * Canvas interaction callbacks
 */
export interface CanvasCallbacks {
  onItemClick?: (id: string) => void;
  onItemMove?: (id: string, normX: number, normY: number) => void;
  onItemLeaderMove?: (id: string, leaderX: number, leaderY: number) => void;
  onItemDelete?: (id: string) => void;
}

/**
 * Canvas display options
 */
export interface CanvasDisplayOptions {
  readonly?: boolean;           // Disable editing
  showDebugOverlay?: boolean;   // Show debug info
  showConfidence?: boolean;     // Show confidence badges (annotations only)
  showLeaderLines?: boolean;    // Show leader lines
  enableDrag?: boolean;         // Enable item dragging
  enableLeaderDrag?: boolean;   // Enable leader point dragging
}
