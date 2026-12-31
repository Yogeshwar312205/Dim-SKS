/**
 * Interactive Canvas Overlay
 * 
 * Shared Fabric.js canvas component that supports both:
 * 1. Balloon mode (Inspection section)
 * 2. Annotation mode (SKS Engineering Analysis)
 */

import React, { useEffect, useRef } from 'react';
import { fabric } from 'fabric';
import {
  EngineeringAnnotation,
  getAnnotationColors
} from '../../types/engineeringAnnotation';

// Helper function to convert normalized coordinates to pixels
function normToPixels(normX: number, normY: number, width: number, height: number) {
  return { x: normX * width, y: normY * height };
}

// Helper function to calculate distance between two points
function calculateDistance(x1: number, y1: number, x2: number, y2: number): number {
  return Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
}

interface InteractiveCanvasOverlayProps {
  width: number;
  height: number;
  mode: 'annotation';  // Start with annotation mode only
  annotations: EngineeringAnnotation[];
  selectedAnnotationId: string | null;
  activeTool?: 'SELECT' | 'ANNOTATION' | 'PAN';
  onAnnotationClick?: (id: string) => void;
  onAnnotationMove?: (id: string, normX: number, normY: number) => void;
  onCanvasClick?: (normX: number, normY: number) => void;
  readonly?: boolean;
  showConfidence?: boolean;
  showDebugOverlay?: boolean;
}

export const InteractiveCanvasOverlay: React.FC<InteractiveCanvasOverlayProps> = ({
  width,
  height,
  mode,
  annotations,
  selectedAnnotationId,
  activeTool = 'SELECT',
  onAnnotationClick,
  onAnnotationMove,
  onCanvasClick,
  readonly = false,
  showConfidence = true,
  showDebugOverlay = false
}) => {
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const fabricCanvasRef = useRef<fabric.Canvas | null>(null);

  // 1. Initialize Fabric.js Canvas
  useEffect(() => {
    if (!canvasElRef.current) return;

    const fabricCanvas = new fabric.Canvas(canvasElRef.current, {
      width,
      height,
      selection: activeTool === 'SELECT',
      hoverCursor: activeTool === 'PAN' ? 'grab' : activeTool === 'ANNOTATION' ? 'crosshair' : (readonly ? 'default' : 'pointer')
    });

    fabricCanvasRef.current = fabricCanvas;

    return () => {
      fabricCanvas.dispose();
      fabricCanvasRef.current = null;
    };
  }, [width, height, readonly, activeTool]);

  // 1.5. Handle canvas clicks for adding annotations
  useEffect(() => {
    const fc = fabricCanvasRef.current;
    if (!fc) return;

    const handleMouseDown = (options: fabric.IEvent) => {
      if (activeTool !== 'ANNOTATION' || !onCanvasClick) return;
      
      // Only create if clicking on empty canvas (not on existing annotation)
      if (options.target) return;
      
      const pointer = fc.getPointer(options.e);
      const normX = pointer.x / width;
      const normY = pointer.y / height;
      
      onCanvasClick(normX, normY);
    };

    fc.on('mouse:down', handleMouseDown);
    
    return () => {
      fc.off('mouse:down', handleMouseDown);
    };
  }, [activeTool, width, height, onCanvasClick]);

  // 2. Render Annotations onto Fabric Canvas
  useEffect(() => {
    const fc = fabricCanvasRef.current;
    if (!fc) return;

    // Clear canvas
    fc.clear();

    // Render each annotation
    annotations.forEach((annotation) => {
      const isSelected = annotation.id === selectedAnnotationId;
      const colors = getAnnotationColors(annotation.reviewDecision);

      // Convert normalized coordinates to pixels
      const { x: px, y: py } = normToPixels(annotation.normX, annotation.normY, width, height);
      const hasLeader =
        annotation.leaderStartX !== null &&
        annotation.leaderStartX !== undefined &&
        annotation.leaderStartY !== null &&
        annotation.leaderStartY !== undefined;

      let leaderLine: fabric.Line | null = null;
      let targetDot: fabric.Circle | null = null;

      // Render leader line if exists (like Inspection)
      if (hasLeader) {
        const { x: lx, y: ly } = normToPixels(
          annotation.leaderStartX!,
          annotation.leaderStartY!,
          width,
          height
        );

        const dist = calculateDistance(px, py, lx, ly);

        // Only show leader if distance is significant
        if (dist > 2) {
          // Target dot at detection location (like Inspection)
          targetDot = new fabric.Circle({
            left: lx,
            top: ly,
            radius: showDebugOverlay ? 5 : 3.5,
            fill: showDebugOverlay ? '#22c55e' : colors.border,
            originX: 'center',
            originY: 'center',
            selectable: false,
            evented: false
          });
          fc.add(targetDot);

          // Leader line (like Inspection - dashed line)
          leaderLine = new fabric.Line([lx, ly, px, py], {
            stroke: colors.border,
            strokeWidth: 2,
            strokeDashArray: [4, 4],
            selectable: false,
            evented: false
          });
          fc.add(leaderLine);
        }
      }

      // Render detection bounding box in debug mode (like Inspection debug)
      if (showDebugOverlay && annotation.bbox) {
        const bbox = annotation.bbox;
        const bboxX = bbox.x0 * width;
        const bboxY = bbox.y0 * height;
        const bboxWidth = (bbox.x1 - bbox.x0) * width;
        const bboxHeight = (bbox.y1 - bbox.y0) * height;

        const debugRect = new fabric.Rect({
          left: bboxX,
          top: bboxY,
          width: bboxWidth,
          height: bboxHeight,
          fill: 'transparent',
          stroke: colors.border,
          strokeWidth: 1.5,
          strokeDashArray: [3, 3],
          selectable: false,
          evented: false,
          opacity: 0.5
        });
        fc.add(debugRect);
      }

      // Create circle (like Inspection balloon)
      const radius = 16;
      const circle = new fabric.Circle({
        radius,
        fill: colors.fill,
        stroke: isSelected ? '#3B82F6' : colors.border,
        strokeWidth: isSelected ? 3.5 : 2.5,
        originX: 'center',
        originY: 'center',
        shadow: isSelected ? new fabric.Shadow({ color: 'rgba(59, 130, 246, 0.6)', blur: 12 }) : undefined
      });

      // Create text (annotation number only, like Inspection)
      const text = new fabric.Text(String(annotation.index), {
        fontSize: String(annotation.index).length > 2 ? 11 : 13,
        fontWeight: 'bold',
        fill: colors.text,
        fontFamily: 'Inter',
        originX: 'center',
        originY: 'center'
      });

      // Group circle and text (like Inspection balloon)
      const annotationGroup = new fabric.Group([circle, text], {
        left: px,
        top: py,
        originX: 'center',
        originY: 'center',
        hasControls: false,
        hasBorders: false,
        selectable: activeTool === 'SELECT' && !readonly,
        data: { annotationId: annotation.id }
      });

      // Click handler
      annotationGroup.on('mousedown', () => {
        if (activeTool === 'SELECT' && onAnnotationClick) {
          onAnnotationClick(annotation.id);
        }
      });

      // Drag handlers (update leader line in real-time)
      if (!readonly) {
        annotationGroup.on('moving', () => {
          if (leaderLine) {
            const currentPx = annotationGroup.left || px;
            const currentPy = annotationGroup.top || py;
            leaderLine.set({ x2: currentPx, y2: currentPy });
            fc.renderAll();
          }
        });

        annotationGroup.on('modified', async () => {
          const newPx = annotationGroup.left || px;
          const newPy = annotationGroup.top || py;

          const newNormX = Math.max(0.01, Math.min(0.99, newPx / width));
          const newNormY = Math.max(0.01, Math.min(0.99, newPy / height));

          if (onAnnotationMove) {
            onAnnotationMove(annotation.id, newNormX, newNormY);
          }
        });
      }

      fc.add(annotationGroup);
    });

    fc.requestRenderAll();
  }, [
    annotations,
    selectedAnnotationId,
    width,
    height,
    readonly,
    activeTool,
    showConfidence,
    showDebugOverlay,
    onAnnotationClick,
    onAnnotationMove
  ]);

  return (
    <div className={`absolute top-0 left-0 ${activeTool === 'PAN' ? 'pointer-events-none' : 'pointer-events-auto'}`}>
      <canvas ref={canvasElRef} />
    </div>
  );
};
