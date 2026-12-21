import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import { EngineeringAnalysisCandidate } from '../types/sksInspection';
import api from '../services/api';
import { PDFCanvas } from '../components/PDFViewer/PDFCanvas';

interface LocationState {
  candidates: EngineeringAnalysisCandidate[];
  drawingId: string;
  drawingName: string;
  drawingUrl?: string;
  focusedCandidateId?: string;
  returnPath: string;
}

export const EngineeringAnalysisDrawingView: React.FC = () => {
  const { runId } = useParams<{ runId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState;

  const [zoomLevel, setZoomLevel] = useState(1.0);
  const [drawingUrl, setDrawingUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | undefined>(state?.focusedCandidateId);
  const [pdfDimensions, setPdfDimensions] = useState({ width: 800, height: 1100, scale: 1 });
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    console.log('Drawing view state:', state);
    
    // Always fetch drawing to get the proper URL
    if (state?.drawingId) {
      // Use the standard API route pattern for PDF files
      const pdfUrl = `/api/drawings/${state.drawingId}/file`;
      console.log('Drawing PDF URL:', pdfUrl);
      setDrawingUrl(pdfUrl);
      setLoading(false);
    } else {
      setError('No drawing information provided');
      setLoading(false);
    }
  }, [state]);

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

  const handleCandidateClick = (candidateId: string) => {
    setFocusedId(candidateId);
    // Scroll to candidate in list (if sidebar is shown)
    const element = document.getElementById(`candidate-${candidateId}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handlePdfRendered = (dimensions: { width: number; height: number; totalPages: number; scale: number }) => {
    console.log('PDF rendered with dimensions:', dimensions);
    setPdfDimensions(dimensions);
  };

  const getStatusColor = (decision?: string): { rgb: string; opacity: number } => {
    switch (decision) {
      case 'ACCEPT':
        return { rgb: '34, 197, 94', opacity: 0.3 }; // Green
      case 'CORRECT':
        return { rgb: '251, 146, 60', opacity: 0.3 }; // Orange
      case 'REJECT':
        return { rgb: '239, 68, 68', opacity: 0.3 }; // Red
      default:
        return { rgb: '156, 163, 175', opacity: 0.3 }; // Gray
    }
  };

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
                {state?.candidates?.length || 0} AI-detected characteristics
              </p>
            </div>
          </div>

          {/* Zoom Controls */}
          <div className="flex items-center gap-2">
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
            Characteristics ({state?.candidates?.length || 0})
          </h2>
          <div className="space-y-2">
            {state?.candidates?.map((candidate, index) => {
              const latestReview = candidate.reviews[0];
              const status = latestReview?.decision || 'PENDING';
              const statusColor = getStatusColor(status);
              const isFocused = focusedId === candidate.id;

              return (
                <button
                  key={candidate.id}
                  id={`candidate-${candidate.id}`}
                  onClick={() => handleCandidateClick(candidate.id)}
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
                          style={{ backgroundColor: `rgb(${statusColor.rgb})` }}
                        >
                          {index + 1}
                        </span>
                        <span
                          className="rounded px-2 py-0.5 text-[10px] font-bold uppercase"
                          style={{
                            backgroundColor: `rgba(${statusColor.rgb}, 0.2)`,
                            color: `rgb(${statusColor.rgb})`
                          }}
                        >
                          {status}
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
                        {candidate.originalDimensionText}
                      </p>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        {candidate.normalizedParameterName.replace(/_/g, ' ')}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Page {candidate.pageNumber} · {candidate.viewReference || 'Unknown view'}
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
              {/* PDF Display using PDFCanvas */}
              <div className="relative inline-block">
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
                
                {/* Detection Highlights Overlay */}
                <div className="pointer-events-none absolute left-0 top-0">
                  <svg
                    width={pdfDimensions.width}
                    height={pdfDimensions.height}
                    className="pointer-events-auto"
                  >
                    {state?.candidates?.map((candidate, index) => {
                      const location = candidate.location as any;
                      const bbox = location?.bbox;
                      if (!bbox) return null;

                      const latestReview = candidate.reviews[0];
                      const status = latestReview?.decision || 'PENDING';
                      const isFocused = focusedId === candidate.id;
                      const statusColor = getStatusColor(status);

                      const x = bbox.x0 * pdfDimensions.width;
                      const y = bbox.y0 * pdfDimensions.height;
                      const width = (bbox.x1 - bbox.x0) * pdfDimensions.width;
                      const height = (bbox.y1 - bbox.y0) * pdfDimensions.height;

                      return (
                        <g key={candidate.id} onClick={() => handleCandidateClick(candidate.id)}>
                          {/* Detection Box */}
                          <rect
                            x={x}
                            y={y}
                            width={width}
                            height={height}
                            fill={isFocused ? 'rgba(6, 182, 212, 0.2)' : `rgba(${statusColor.rgb}, ${statusColor.opacity})`}
                            stroke={isFocused ? '#06b6d4' : `rgb(${statusColor.rgb})`}
                            strokeWidth={isFocused ? 4 : 2}
                            className={isFocused ? 'animate-pulse cursor-pointer' : 'cursor-pointer'}
                            style={isFocused ? {
                              filter: 'drop-shadow(0 0 10px rgba(6, 182, 212, 0.8))'
                            } : undefined}
                          />
                          
                          {/* Number Label */}
                          <circle
                            cx={x - 12}
                            cy={y - 12}
                            r={14}
                            fill={isFocused ? '#06b6d4' : `rgb(${statusColor.rgb})`}
                            className="cursor-pointer"
                          />
                          <text
                            x={x - 12}
                            y={y - 12}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill="white"
                            fontSize="12"
                            fontWeight="bold"
                            className="cursor-pointer"
                          >
                            {index + 1}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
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

      {/* Legend */}
      <footer className="border-t border-slate-200 bg-white px-4 py-2 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-6 text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-300">Legend:</span>
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 rounded border-2 border-green-600 bg-green-100"></div>
            <span className="text-slate-600 dark:text-slate-400">Accepted</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 rounded border-2 border-orange-600 bg-orange-100"></div>
            <span className="text-slate-600 dark:text-slate-400">Corrected</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 rounded border-2 border-red-600 bg-red-100"></div>
            <span className="text-slate-600 dark:text-slate-400">Rejected</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 rounded border-2 border-gray-600 bg-gray-100"></div>
            <span className="text-slate-600 dark:text-slate-400">Pending</span>
          </div>
          <div className="ml-4 flex items-center gap-2">
            <div className="h-3 w-3 animate-pulse rounded border-2 border-cyan-600 bg-cyan-200 shadow-lg shadow-cyan-500/50"></div>
            <span className="text-slate-600 dark:text-slate-400">Focused</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
