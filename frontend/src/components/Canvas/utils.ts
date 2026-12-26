/**
 * Canvas Rendering Utilities
 * 
 * Helper functions for rendering balloons and annotations on Fabric.js canvas
 */

import { fabric } from 'fabric';
import { Balloon } from '../../types/balloon';
import { EngineeringAnnotation, getAnnotationColors } from '../../types/engineeringAnnotation';

/**
 * Calculate distance between two points
 */
export function calculateDistance(x1: number, y1: number, x2: number, y2: number): number {
  return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
}

/**
 * Normalize coordinates (ensure within 0-1 range)
 */
export function normalizeCoordinates(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.max(0, Math.min(1, x)),
    y: Math.max(0, Math.min(1, y))
  };
}

/**
 * Convert normalized coordinates to canvas pixels
 */
export function normToPixels(normX: number, normY: number, width: number, height: number): { x: number; y: number } {
  return {
    x: normX * width,
    y: normY * height
  };
}

/**
 * Convert canvas pixels to normalized coordinates
 */
export function pixelsToNorm(x: number, y: number, width: number, height: number): { normX: number; normY: number } {
  return {
    normX: x / width,
    normY: y / height
  };
}

/**
 * Create a balloon circle with number
 */
export function createBalloonCircle(
  balloon: Balloon,
  px: number,
  py: number,
  isSelected: boolean
): fabric.Group {
  const colors = {
    fill: '#f0f9ff',
    border: '#0ea5e9',
    text: '#0c4a6e'
  };

  const circle = new fabric.Circle({
    radius: 16,
    fill: colors.fill,
    stroke: colors.border,
    strokeWidth: isSelected ? 3 : 2,
    originX: 'center',
    originY: 'center',
    shadow: isSelected ? new fabric.Shadow({ color: 'rgba(59, 130, 246, 0.6)', blur: 12 }) : undefined
  });

  const text = new fabric.Text(String(balloon.balloonNumber), {
    fontSize: String(balloon.balloonNumber).length > 2 ? 11 : 13,
    fontWeight: 'bold',
    fill: colors.text,
    originX: 'center',
    originY: 'center'
  });

  return new fabric.Group([circle, text], {
    left: px,
    top: py,
    selectable: true,
    hasControls: false,
    hasBorders: false,
    hoverCursor: 'move',
    lockRotation: true,
    lockScalingX: true,
    lockScalingY: true
  });
}

/**
 * Create an annotation circle with index number
 */
export function createAnnotationCircle(
  annotation: EngineeringAnnotation,
  px: number,
  py: number,
  isSelected: boolean
): fabric.Group {
  const colors = getAnnotationColors(annotation.reviewDecision);

  const circle = new fabric.Circle({
    radius: 18,  // Slightly larger than balloons
    fill: colors.fill,
    stroke: colors.border,
    strokeWidth: isSelected ? 3 : 2,
    originX: 'center',
    originY: 'center',
    shadow: isSelected ? new fabric.Shadow({ color: colors.border, blur: 12, offsetX: 0, offsetY: 0 }) : undefined
  });

  const text = new fabric.Text(String(annotation.index), {
    fontSize: String(annotation.index).length > 2 ? 11 : 13,
    fontWeight: 'bold',
    fill: colors.text,
    originX: 'center',
    originY: 'center'
  });

  const group = new fabric.Group([circle, text], {
    left: px,
    top: py,
    selectable: true,
    hasControls: false,
    hasBorders: false,
    hoverCursor: 'move',
    lockRotation: true,
    lockScalingX: true,
    lockScalingY: true
  });

  // Store annotation metadata on the group
  (group as any).annotationId = annotation.id;
  (group as any).annotationData = annotation;

  return group;
}

/**
 * Create a leader line from target point to circle
 */
export function createLeaderLine(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  color: string,
  isSelected: boolean
): fabric.Line {
  return new fabric.Line([startX, startY, endX, endY], {
    stroke: color,
    strokeWidth: isSelected ? 3 : 2,
    selectable: false,
    evented: false
  });
}

/**
 * Create a target dot at detection location
 */
export function createTargetDot(
  x: number,
  y: number,
  color: string,
  radius: number = 4
): fabric.Circle {
  return new fabric.Circle({
    left: x,
    top: y,
    radius,
    fill: color,
    stroke: '#ffffff',
    strokeWidth: 2,
    originX: 'center',
    originY: 'center',
    selectable: false,
    evented: false
  });
}

/**
 * Create a detection bounding box (dashed rectangle)
 */
export function createDetectionBox(
  bbox: { x0: number; y0: number; x1: number; y1: number },
  width: number,
  height: number,
  color: string = '#94a3b8'
): fabric.Rect {
  return new fabric.Rect({
    left: bbox.x0 * width,
    top: bbox.y0 * height,
    width: (bbox.x1 - bbox.x0) * width,
    height: (bbox.y1 - bbox.y0) * height,
    fill: 'transparent',
    stroke: color,
    strokeWidth: 1,
    strokeDashArray: [5, 5],
    selectable: false,
    evented: false
  });
}

/**
 * Create a confidence badge (percentage)
 */
export function createConfidenceBadge(
  confidence: number,
  px: number,
  py: number
): fabric.Group {
  const percentage = Math.round(confidence * 100);
  const badgeText = `${percentage}%`;
  
  const bgColor = confidence >= 0.9 ? '#22c55e' : confidence >= 0.7 ? '#fb923c' : '#ef4444';
  
  const bg = new fabric.Rect({
    width: 32,
    height: 16,
    fill: bgColor,
    rx: 8,
    ry: 8,
    originX: 'center',
    originY: 'center'
  });

  const text = new fabric.Text(badgeText, {
    fontSize: 9,
    fontWeight: 'bold',
    fill: '#ffffff',
    originX: 'center',
    originY: 'center'
  });

  return new fabric.Group([bg, text], {
    left: px,
    top: py + 24,  // Position below the annotation circle
    selectable: false,
    evented: false
  });
}

/**
 * Create a parameter name label
 */
export function createParameterLabel(
  parameterName: string,
  px: number,
  py: number,
  color: string = '#64748b'
): fabric.Text {
  return new fabric.Text(parameterName, {
    left: px,
    top: py + 44,  // Position below confidence badge
    fontSize: 10,
    fill: color,
    fontFamily: 'Inter, sans-serif',
    originX: 'center',
    originY: 'top',
    selectable: false,
    evented: false
  });
}
