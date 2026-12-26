/**
 * SKS Engineering Drawing Workspace
 * 
 * Interactive drawing view for SKS Engineering Analysis with movable annotations
 * Uses Fabric.js canvas overlay (like Inspection section)
 */

import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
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
  const [zoomLevel, setZoomLevel] = useState(1.0);
  const [drawingUrl, setDrawingUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pdfDimensions, setPdfDimensions] = useState({ width: 0, height: 0, scale: 1 });
  const [showConfidence, setShowConfidence] = useState(true);
  const [showDebugOverlay, setShowDebugOverlay] = useState(false);
  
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
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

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

  const handleAnnotationMove = (annotationId: string, normX: number, normY: number) => {
    // Update annotation position locally
    setAnnotations((prev) =>
      prev.map((ann) =>
        ann.id === annotationId ? { ...ann, normX, normY } : ann
      )
    );

    // TODO: Sync to backend in Phase 5
    console.log(`Annotation ${annotationId} moved to (${normX}, ${normY})`);
  };

  const handlePdfRendered = (dimensions: { width: number; height: number; totalPages: number; scale: number }) => {
    console.log('PDF rendered with dimensions:', dimensions);
    setPdfDimensions(dimensions);
  };

  const handleCandidateClick = (candidateId: string) => {
    setSelectedAnnotationId(candidateId);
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

          {/* Right: Controls */}
          <div className="flex items-center gap-4">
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
          <div className="space-y-2">
            {annotations.map((annotation) => {
              const isFocused = selectedAnnotationId === annotation.id;
              const colors = getAnnotationColors(annotation.reviewDecision);
              const statusColor = colors.border;

              return (
                <button
                  key={annotation.id}
                  id={`candidate-${annotation.id}`}
                  onClick={() => handleCandidateClick(annotation.id)}
                  className={`w-full rounded-lg border p-3 text-left transition-all ${
                    isFocused
                      ? 'border-cyan-500 bg-cyan-50 ring-2 ring-cyan-500 dark:bg-cyan-950/30'
                      : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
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
                      <p className="mt-1 text-xs text-slate-500">
                        Page {annotation.pageNumber} · {annotation.viewReference || 'Unknown view'}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Canvas Area */}
        <div
          ref={containerRef}
          className="relative flex-1 overflow-auto bg-slate-100 dark:bg-slate-950"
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
                    onAnnotationClick={handleAnnotationClick}
                    onAnnotationMove={handleAnnotationMove}
                    readonly={false}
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
