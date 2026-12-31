/**
 * SKS Engineering Drawing Workspace
 * 
 * Interactive drawing view for SKS Engineering Analysis with movable annotations
 * Uses Fabric.js canvas overlay (like Inspection section)
 */

import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, ZoomIn, ZoomOut, Maximize2, Check, X, MousePointer, CircleDot, Move, Trash2 } from 'lucide-react';
import api from '../services/api';
import { PDFCanvas } from '../components/PDFViewer/PDFCanvas';
import { InteractiveCanvasOverlay } from '../components/Canvas/InteractiveCanvasOverlay';
import {
  EngineeringAnnotation,
  candidateToAnnotation,
  getAnnotationColors
} from '../types/engineeringAnnotation';
import type { EngineeringAnalysisCandidate } from '../types/engineeringAnnotation';

interface LocationState {
  candidates: EngineeringAnalysisCandidate[];
  drawingId: string;
  drawingName: string;
  drawingUrl?: string;
  focusedCandidateId?: string;
  returnPath: string;
}

export const SksEngineeringDrawingWorkspace: React.FC = () => {
  const { runId } = useParams<{ runId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState;

  // State
  const [annotations, setAnnotations] = useState<EngineeringAnnotation[]>([]);
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(
    state?.focusedCandidateId || null
  );
  const [activeTool, setActiveTool] = useState<'SELECT' | 'ANNOTATION' | 'PAN'>('SELECT');
  const [reviewingAnnotationId, setReviewingAnnotationId] = useState<string | null>(null);
  const [correctingAnnotationId, setCorrectingAnnotationId] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [isCreatingAnnotation, setIsCreatingAnnotation] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1.0);
  const [drawingUrl, setDrawingUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pdfDimensions, setPdfDimensions] = useState({ width: 0, height: 0, scale: 1 });
  const [showConfidence, setShowConfidence] = useState(true);
  const [showDebugOverlay, setShowDebugOverlay] = useState(false);
  
  // Pan state
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0, scrollLeft: 0, scrollTop: 0 });
  
  const containerRef = useRef<HTMLDivElement>(null);

  // Convert candidates to annotations on load
  useEffect(() => {
    if (state?.candidates) {
      const annotationsFromCandidates = state.candidates.map((candidate, index) =>
        candidateToAnnotation(candidate, index + 1)
      );
      setAnnotations(annotationsFromCandidates);
    }
  }, [state?.candidates]);

  // Setup drawing URL
  useEffect(() => {
    console.log('Drawing view state:', state);
    
    if (state?.drawingId) {
      const pdfUrl = `/api/drawings/${state.drawingId}/file`;
      console.log('Drawing PDF URL:', pdfUrl);
      setDrawingUrl(pdfUrl);
      setLoading(false);
    } else {
      setError('No drawing information provided');
      setLoading(false);
    }
  }, [state]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if typing in input field
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }

      if (e.key === 'Escape') {
        setSelectedAnnotationId(null);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedAnnotationId) {
        e.preventDefault();
        handleDeleteAnnotation();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedAnnotationId]);

  // Handlers
  const handleBack = () => {
    navigate(state?.returnPath || '/sks-workspace');
  };

  const handleZoomIn = () => {
    setZoomLevel((prev) => Math.min(prev + 0.25, 4.0));
  };

  const handleZoomOut = () => {
    setZoomLevel((prev) => Math.max(prev - 0.25, 0.25));
  };

  const handleFitToScreen = () => {
    setZoomLevel(1.0);
  };

  const handleAnnotationClick = (annotationId: string) => {
    setSelectedAnnotationId(annotationId);
    
    // Scroll to candidate in sidebar
    const element = document.getElementById(`candidate-${annotationId}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handleAnnotationMove = async (annotationId: string, normX: number, normY: number) => {
    // Update annotation position locally (optimistic update)
    setAnnotations((prev) =>
      prev.map((ann) =>
        ann.id === annotationId ? { ...ann, normX, normY } : ann
      )
    );

    // Persist to backend
    try {
      const annotation = annotations.find(a => a.id === annotationId);
      await api.patch(
        `/sks/workspaces/analysis-candidates/${encodeURIComponent(annotationId)}/position`,
        {
          normX,
          normY,
          leaderX: annotation?.leaderStartX,
          leaderY: annotation?.leaderStartY
        }
      );
      console.log(`Annotation ${annotationId} position saved to database`);
    } catch (err: any) {
      console.error('Failed to save annotation position:', err);
      // Optionally revert the change or show error to user
    }
  };

  const handlePdfRendered = (dimensions: { width: number; height: number; totalPages: number; scale: number }) => {
    console.log('PDF rendered with dimensions:', dimensions);
    setPdfDimensions(dimensions);
  };

  const handleCandidateClick = (candidateId: string) => {
    setSelectedAnnotationId(candidateId);
  };

  const handleMouseDownPan = (e: React.MouseEvent) => {
    if (activeTool !== 'PAN' || !containerRef.current) return;
    
    setIsPanning(true);
    setPanStart({
      x: e.clientX,
      y: e.clientY,
      scrollLeft: containerRef.current.scrollLeft,
      scrollTop: containerRef.current.scrollTop
    });
  };

  // Window-level pan handler
  useEffect(() => {
    if (!isPanning) return;

    const handleWindowMouseMove = (e: MouseEvent) => {
      if (!containerRef.current) return;
      const dx = e.clientX - panStart.x;
      const dy = e.clientY - panStart.y;
      containerRef.current.scrollLeft = panStart.scrollLeft - dx;
      containerRef.current.scrollTop = panStart.scrollTop - dy;
    };

    const handleWindowMouseUp = () => {
      setIsPanning(false);
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
  }, [isPanning, panStart]);

  const handleReview = async (candidateId: string, decision: 'ACCEPT' | 'CORRECT' | 'REJECT') => {
    setReviewingAnnotationId(candidateId);
    setReviewError(null);
    
    try {
      await api.post(
        `/sks/workspaces/analysis-candidates/${encodeURIComponent(candidateId)}/reviews`,
        { decision, comment: null }
      );
      
      // After successful review, reload the analysis run to get updated corrections
      if (runId) {
        const response = await api.get(`/sks/workspaces/analysis-runs/${runId}`);
        const run = response.data.run;
        
        if (run?.candidates) {
          const updatedAnnotations = run.candidates.map((candidate: any, index: number) =>
            candidateToAnnotation(candidate, index + 1)
          );
          setAnnotations(updatedAnnotations);
        }
      }
      
      // Close correction form if open
      if (decision === 'CORRECT') {
        setCorrectingAnnotationId(null);
      }
    } catch (err: any) {
      console.error('Failed to review candidate:', err);
      setReviewError(err?.response?.data?.error || 'Failed to submit review');
    } finally {
      setReviewingAnnotationId(null);
    }
  };

  const handleDeleteAnnotation = async () => {
    if (!selectedAnnotationId) return;
    
    // Confirm deletion
    const annotation = annotations.find(a => a.id === selectedAnnotationId);
    if (!annotation) return;
    
    const confirmDelete = window.confirm(
      `Delete annotation #${annotation.index}?\n\n"${annotation.originalText}"\n\nThis will remove it from the analysis.`
    );
    
    if (!confirmDelete) return;
    
    try {
      // Call backend API to soft delete
      await api.delete(`/sks/workspaces/analysis-candidates/${encodeURIComponent(selectedAnnotationId)}`);
      
      // Remove from local state after successful deletion
      setAnnotations((prev) => prev.filter(ann => ann.id !== selectedAnnotationId));
      setSelectedAnnotationId(null);
      
      console.log(`Annotation ${selectedAnnotationId} deleted successfully`);
    } catch (err: any) {
      console.error('Failed to delete annotation:', err);
      alert('Failed to delete annotation: ' + (err?.response?.data?.error || err.message));
    }
  };

  const handleCanvasClick = async (normX: number, normY: number) => {
    if (activeTool !== 'ANNOTATION' || isCreatingAnnotation) return;
    
    setIsCreatingAnnotation(true);
    
    try {
      // Find collision-free position (similar to Inspection balloon logic)
      const finalPos = findCollisionFreePosition(normX, normY, annotations, pdfDimensions.width, pdfDimensions.height);
      
      // Create backend candidate first
      const response = await api.post(`/sks/workspaces/analysis-runs/${runId}/candidates`, {
        pageNumber: 1,
        normX: finalPos.x,
        normY: finalPos.y,
        leaderStartX: normX,
        leaderStartY: normY,
        originalText: 'Manual Entry',
        parameterName: 'unknown',
        value: null,
        unit: null,
        viewReference: null
      });
      
      const candidate = response.data.candidate;
      
      // Create annotation from backend response
      const newIndex = annotations.length + 1;
      const newAnnotation: EngineeringAnnotation = {
        id: candidate.id,
        candidateId: candidate.id,
        pageNumber: 1,
        normX: finalPos.x,
        normY: finalPos.y,
        leaderStartX: normX,
        leaderStartY: normY,
        originalText: candidate.originalDimensionText,
        parameterName: candidate.normalizedParameterName,
        nominalValue: candidate.value || 0,
        unit: candidate.unit || '',
        confidence: 1.0,
        reviewDecision: 'PENDING',
        index: newIndex,
        bbox: {
          x0: normX - 0.01,
          y0: normY - 0.01,
          x1: normX + 0.01,
          y1: normY + 0.01
        }
      };
      
      // Add to local state
      setAnnotations((prev) => [...prev, newAnnotation]);
      setSelectedAnnotationId(newAnnotation.id);
      
      console.log('Manual annotation created:', newAnnotation.id);
      
    } catch (err: any) {
      console.error('Failed to create annotation:', err);
      alert('Failed to create annotation: ' + (err?.response?.data?.error || err.message));
    } finally {
      setIsCreatingAnnotation(false);
    }
  };

  // Collision avoidance helper function
  const findCollisionFreePosition = (
    targetX: number,
    targetY: number,
    existingAnnotations: EngineeringAnnotation[],
    width: number,
    height: number
  ): { x: number; y: number } => {
    const radius = 22 / width; // Annotation radius in normalized coordinates
    let finalX = targetX;
    let finalY = targetY;
    let attempts = 0;
    let angle = 0;
    let distance = 0;
    
    while (attempts < 20) {
      let isColliding = false;
      
      for (const ann of existingAnnotations) {
        const dist = Math.hypot(finalX - ann.normX, finalY - ann.normY);
        
        if (dist < radius * 2.2) {
          isColliding = true;
          break;
        }
      }
      
      if (!isColliding) {
        return { x: finalX, y: finalY };
      }
      
      attempts++;
      angle += (Math.PI / 4); // 45 degrees
      distance = radius * 2.5 * Math.ceil(attempts / 8);
      finalX = targetX + Math.cos(angle) * distance;
      finalY = targetY + Math.sin(angle) * distance;
      
      // Keep within bounds
      finalX = Math.max(0.02, Math.min(0.98, finalX));
      finalY = Math.max(0.02, Math.min(0.98, finalY));
    }
    
    return { x: targetX, y: targetY };
  };

  // Loading state
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-center">
          <div className="mb-4 inline-block h-12 w-12 animate-spin rounded-full border-4 border-cyan-700 border-r-transparent"></div>
          <p className="text-sm text-slate-600 dark:text-slate-400">Loading drawing...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error || !state) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center dark:border-red-900 dark:bg-red-950/30">
          <p className="mb-4 text-lg font-semibold text-red-900 dark:text-red-200">
            {error || 'Invalid navigation state'}
          </p>
          <button
            onClick={handleBack}
            className="rounded-lg bg-cyan-700 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-600"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-slate-50 dark:bg-slate-950">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          {/* Left: Back button and title */}
          <div className="flex items-center gap-3">
            <button
              onClick={handleBack}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Analysis
            </button>
            <div>
              <h1 className="text-lg font-bold text-slate-950 dark:text-white">
                {state?.drawingName || 'Drawing View'}
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {annotations.length} AI-detected characteristics
              </p>
            </div>
          </div>

          {/* Right: Tool Selection & Controls */}
          <div className="flex items-center gap-4">
            {/* Tool Selection */}
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-950">
              <button
                onClick={() => setActiveTool('SELECT')}
                className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                  activeTool === 'SELECT'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                    : 'text-slate-700 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
                title="Select Tool (Select and move annotations)"
              >
                <MousePointer className="h-4 w-4" />
                <span>Select</span>
              </button>

              <button
                onClick={() => setActiveTool('ANNOTATION')}
                className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                  activeTool === 'ANNOTATION'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                    : 'text-slate-700 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
                title="Add Annotation Tool (Click on drawing to add)"
              >
                <CircleDot className="h-4 w-4" />
                <span>Add Annotation</span>
              </button>

              <button
                onClick={() => setActiveTool('PAN')}
                className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                  activeTool === 'PAN'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                    : 'text-slate-700 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
                title="Pan Tool (Drag to move the view)"
              >
                <Move className="h-4 w-4" />
                <span>Pan</span>
              </button>
            </div>

            {/* Delete Button */}
            {selectedAnnotationId && activeTool === 'SELECT' && (
              <button
                onClick={handleDeleteAnnotation}
                className="flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 transition-colors hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300"
                title="Delete Selected Annotation (Delete key)"
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </button>
            )}

            {/* Divider */}
            <div className="h-6 w-px bg-slate-300 dark:bg-slate-700" />

            {/* Zoom controls */}
            <button
              onClick={handleZoomOut}
              className="rounded-lg border border-slate-300 p-2 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
              title="Zoom Out"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="min-w-[60px] text-center text-sm font-semibold text-slate-700 dark:text-slate-300">
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              onClick={handleZoomIn}
              className="rounded-lg border border-slate-300 p-2 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
              title="Zoom In"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              onClick={handleFitToScreen}
              className="rounded-lg border border-slate-300 p-2 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
              title="Fit to Screen"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar - Characteristics List */}
        <aside className="w-80 overflow-y-auto border-r border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Characteristics ({annotations.length})
          </h2>
          
          {/* Review Error Message */}
          {reviewError && (
            <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 p-2 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
              {reviewError}
            </div>
          )}
          
          <div className="space-y-2">
            {annotations.map((annotation) => {
              const isFocused = selectedAnnotationId === annotation.id;
              const isReviewing = reviewingAnnotationId === annotation.id;
              const colors = getAnnotationColors(annotation.reviewDecision);
              const statusColor = colors.border;

              return (
                <div
                  key={annotation.id}
                  id={`candidate-${annotation.id}`}
                  className={`rounded-lg border p-3 transition-all ${
                    isFocused
                      ? 'border-cyan-500 bg-cyan-50 ring-2 ring-cyan-500 dark:bg-cyan-950/30'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {/* Header with number and status */}
                  <div className="flex items-start justify-between gap-2">
                    <button
                      onClick={() => handleCandidateClick(annotation.id)}
                      className="flex-1 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white"
                          style={{ backgroundColor: statusColor }}
                        >
                          {annotation.index}
                        </span>
                        <span
                          className="rounded px-2 py-0.5 text-[10px] font-bold uppercase"
                          style={{
                            backgroundColor: `${statusColor}20`,
                            color: statusColor
                          }}
                        >
                          {annotation.reviewDecision}
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
                        {annotation.originalText}
                      </p>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        {annotation.parameterName}
                      </p>
                      <p className="mt-1 text-xs font-semibold text-cyan-700 dark:text-cyan-400">
                        {annotation.nominalValue !== null && annotation.nominalValue !== undefined 
                          ? `${annotation.nominalValue} ${annotation.unit}` 
                          : 'No value'}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Page {annotation.pageNumber} · {annotation.viewReference || 'Unknown view'}
                      </p>
                    </button>
                  </div>

                  {/* Review Actions */}
                  <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                    {/* Quick Actions */}
                    {correctingAnnotationId !== annotation.id ? (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleReview(annotation.id, 'ACCEPT')}
                          disabled={isReviewing || annotation.reviewDecision === 'ACCEPT'}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1.5 text-xs font-bold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:opacity-50 disabled:cursor-not-allowed dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300"
                          title="Accept this dimension as correct"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Accept
                        </button>
                        
                        <button
                          onClick={() => setCorrectingAnnotationId(annotation.id)}
                          disabled={isReviewing}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1.5 text-xs font-bold text-amber-800 transition-colors hover:bg-amber-100 disabled:opacity-50 disabled:cursor-not-allowed dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300"
                          title="Correct this dimension"
                        >
                          Correct
                        </button>
                        
                        <button
                          onClick={() => handleReview(annotation.id, 'REJECT')}
                          disabled={isReviewing || annotation.reviewDecision === 'REJECT'}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-2 py-1.5 text-xs font-bold text-rose-800 transition-colors hover:bg-rose-100 disabled:opacity-50 disabled:cursor-not-allowed dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300"
                          title="Reject this dimension as incorrect"
                        >
                          <X className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      </div>
                    ) : (
                      /* Correction Note */
                      <div className="rounded-lg bg-amber-50 p-2 dark:bg-amber-950/20">
                        <p className="text-xs text-amber-800 dark:text-amber-300">
                          For detailed corrections, please use the main Engineering Analysis panel.
                        </p>
                        <div className="mt-2 flex gap-2">
                          <button
                            onClick={() => handleReview(annotation.id, 'CORRECT')}
                            disabled={isReviewing}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-amber-600 bg-amber-100 px-2 py-1.5 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-200 disabled:opacity-50 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-200"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Mark for Correction
                          </button>
                          <button
                            onClick={() => setCorrectingAnnotationId(null)}
                            className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                  
                  {/* Loading indicator */}
                  {isReviewing && (
                    <div className="mt-2 flex items-center justify-center gap-2 text-xs text-slate-500">
                      <div className="h-3 w-3 animate-spin rounded-full border-2 border-cyan-600 border-t-transparent"></div>
                      <span>Submitting...</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {/* Canvas Area */}
        <div
          ref={containerRef}
          onMouseDown={handleMouseDownPan}
          className={`relative flex-1 overflow-auto bg-slate-100 dark:bg-slate-950 ${
            activeTool === 'PAN' 
              ? (isPanning ? 'cursor-grabbing' : 'cursor-grab')
              : activeTool === 'ANNOTATION'
              ? 'cursor-crosshair'
              : ''
          }`}
        >
          {drawingUrl ? (
            <div className="relative p-8">
              {/* PDF Display with Interactive Canvas Overlay */}
              <div className="relative inline-block shadow-2xl rounded border border-slate-300 dark:border-slate-800 bg-white">
                <PDFCanvas
                  pdfUrl={drawingUrl}
                  containerWidth={containerRef.current?.clientWidth || 800}
                  containerHeight={containerRef.current?.clientHeight || 1100}
                  currentPage={1}
                  zoomLevel={zoomLevel}
                  fitMode="CUSTOM"
                  useStore={false}
                  onPageRendered={handlePdfRendered}
                />
                
                {/* Interactive Fabric.js Canvas Overlay - Only render when PDF has dimensions */}
                {pdfDimensions.width > 0 && pdfDimensions.height > 0 && (
                  <InteractiveCanvasOverlay
                    width={pdfDimensions.width}
                    height={pdfDimensions.height}
                    mode="annotation"
                    annotations={annotations}
                    selectedAnnotationId={selectedAnnotationId}
                    activeTool={activeTool}
                    onAnnotationClick={handleAnnotationClick}
                    onAnnotationMove={handleAnnotationMove}
                    onCanvasClick={handleCanvasClick}
                    readonly={activeTool === 'PAN'}
                    showConfidence={showConfidence}
                    showDebugOverlay={showDebugOverlay}
                  />
                )}
              </div>
            </div>
          ) : (
            <div className="flex h-full items-center justify-center">
              <div className="text-center">
                <p className="text-lg font-semibold text-red-600">No drawing URL available</p>
                <p className="mt-2 text-sm text-slate-600">Drawing path: {drawingUrl || 'undefined'}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer - Legend */}
      <footer className="border-t border-slate-200 bg-white px-4 py-2 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-6">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Legend:</span>
            <div className="flex items-center gap-2">
              <div className="h-3 w-3 rounded-full border-2 border-green-600 bg-green-100"></div>
              <span className="text-slate-600 dark:text-slate-400">Accepted</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-3 w-3 rounded-full border-2 border-orange-600 bg-orange-100"></div>
              <span className="text-slate-600 dark:text-slate-400">Corrected</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-3 w-3 rounded-full border-2 border-red-600 bg-red-100"></div>
              <span className="text-slate-600 dark:text-slate-400">Rejected</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-3 w-3 rounded-full border-2 border-gray-600 bg-gray-100"></div>
              <span className="text-slate-600 dark:text-slate-400">Pending</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
