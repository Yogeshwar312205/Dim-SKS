import React, { FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  Download,
  LoaderCircle,
  Play,
  ShieldCheck,
  X,
  FileText
} from 'lucide-react';
import api from '../../services/api';
import { useAuthStore } from '../../store/useAuthStore';
import { parseTolerance, formatToleranceType, getToleranceSymbol } from '../../utils/toleranceParser';
import {
  EngineeringAnalysisCandidate,
  EngineeringAnalysisRun,
  EngineeringAnalysisRunSummary,
  EngineeringCandidateCorrection,
  EngineeringReviewDecision,
  SksWorkspaceSession
} from '../../types/sksInspection';
import { EngineeringAnalysisLirDialog } from './EngineeringAnalysisLirDialog';

const parameterNames = [
  'overall_length',
  'linear_length',
  'width_across_flats',
  'width_across_corners',
  'diameter',
  'bearing_diameter',
  'flange_diameter',
  'flange_thickness',
  'head_height',
  'thread_diameter',
  'thread_pitch',
  'thread_length',
  'thread_runout',
  'dog_point_diameter',
  'dog_point_length',
  'radius',
  'angle',
  'unknown'
];

type ReviewSubmission = {
  decision: EngineeringReviewDecision;
  correction?: EngineeringCandidateCorrection;
  comment: string | null;
};

function getErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as {
      response?: { data?: { error?: string } };
    }).response;
    if (response?.data?.error) return response.data.error;
  }
  if (error instanceof Error) return error.message;
  return 'The engineering-analysis request failed.';
}

function formatParameter(value: string): string {
  return value.replace(/_/g, ' ');
}

interface CandidateCardProps {
  candidate: EngineeringAnalysisCandidate;
  canReview: boolean;
  busy: boolean;
  onReview: (candidateId: string, submission: ReviewSubmission) => Promise<boolean>;
}

const CandidateCard: React.FC<CandidateCardProps> = ({
  candidate,
  canReview,
  busy,
  onReview
}) => {
  const [editing, setEditing] = useState(false);
  const [comment, setComment] = useState('');
  
  // LIR state
  const [observations, setObservations] = useState({
    observation1: candidate.observation1 ?? null,
    observation2: candidate.observation2 ?? null,
    observation3: candidate.observation3 ?? null,
    observation4: candidate.observation4 ?? null,
    observation5: candidate.observation5 ?? null
  });
  const [mmr, setMmr] = useState(candidate.mmr || '');
  const [evaluationStatus, setEvaluationStatus] = useState(candidate.evaluationStatus || 'PENDING');
  const [savingObservations, setSavingObservations] = useState(false);
  
  // Approval state
  const [engineerApprovalStatus, setEngineerApprovalStatus] = useState(
    candidate.engineerApprovalStatus || 'PENDING'
  );
  const [approvalComment, setApprovalComment] = useState('');
  const [showApprovalSection, setShowApprovalSection] = useState(false);
  const [approvingCandidate, setApprovingCandidate] = useState(false);

  // Auto-calculate tolerance values if not present
  const calculatedTolerance = React.useMemo(() => {
    // If already have values from backend, use them
    if (candidate.specificationMin !== null || candidate.specificationMax !== null || candidate.toleranceType) {
      return {
        specificationMin: candidate.specificationMin,
        specificationMax: candidate.specificationMax,
        nominalValue: candidate.nominalValue,
        toleranceType: candidate.toleranceType
      };
    }
    // Otherwise, parse from original text
    return parseTolerance(candidate.originalDimensionText);
  }, [candidate.originalDimensionText, candidate.specificationMin, candidate.specificationMax, candidate.nominalValue, candidate.toleranceType]);
  
  const savedCorrection = candidate.reviews.find(
    (review) => review.decision === 'CORRECT' && review.correction
  )?.correction;
  const [parameterName, setParameterName] = useState(
    savedCorrection?.normalizedParameterName || candidate.normalizedParameterName
  );
  const [value, setValue] = useState(
    savedCorrection
      ? savedCorrection.value === null ? '' : String(savedCorrection.value)
      : candidate.value === null ? '' : String(candidate.value)
  );
  const [unit, setUnit] = useState(savedCorrection?.unit || candidate.unit || '');
  const [pageNumber, setPageNumber] = useState(
    String(savedCorrection?.pageNumber || candidate.pageNumber)
  );
  const [viewReference, setViewReference] = useState(
    savedCorrection?.viewReference || candidate.viewReference || 'unknown'
  );
  const latestReview = candidate.reviews[0];
  const latestCorrection = candidate.reviews.find(
    (review) => review.decision === 'CORRECT' && review.correction
  )?.correction;

  // Save observations and MMR to backend
  const saveObservations = async () => {
    setSavingObservations(true);
    try {
      const response = await api.patch(
        `/sks/workspaces/analysis-candidates/${candidate.id}/observations`,
        {
          observation1: observations.observation1,
          observation2: observations.observation2,
          observation3: observations.observation3,
          observation4: observations.observation4,
          observation5: observations.observation5,
          mmr
        }
      );
      
      if (response.data.success) {
        setEvaluationStatus(response.data.candidate.evaluationStatus);
        console.log('✅ Observations saved and evaluated:', response.data.candidate.evaluationStatus);
      }
    } catch (error) {
      console.error('❌ Failed to save observations:', error);
    } finally {
      setSavingObservations(false);
    }
  };

  // Handle observation input change
  const handleObservationChange = (obsNum: number, value: string) => {
    const numValue = value === '' ? null : parseFloat(value);
    setObservations((prev) => ({
      ...prev,
      [`observation${obsNum}`]: numValue
    }));
  };

  // Handle MMR change
  const handleMmrChange = (value: string) => {
    setMmr(value);
  };

  // Handle approval
  const handleApprove = async () => {
    setApprovingCandidate(true);
    try {
      const response = await api.post(
        `/sks/workspaces/analysis-candidates/${candidate.id}/approve`,
        { comment: approvalComment.trim() || null }
      );
      
      if (response.data.success) {
        setEngineerApprovalStatus('APPROVED');
        setShowApprovalSection(false);
        console.log('✅ Inspection result approved');
      }
    } catch (error: any) {
      console.error('❌ Failed to approve:', error);
      alert(error.response?.data?.error || 'Failed to approve inspection result');
    } finally {
      setApprovingCandidate(false);
    }
  };

  // Handle rejection
  const handleReject = async () => {
    if (!approvalComment.trim()) {
      alert('Please provide a reason for rejection');
      return;
    }
    
    setApprovingCandidate(true);
    try {
      const response = await api.post(
        `/sks/workspaces/analysis-candidates/${candidate.id}/reject`,
        { comment: approvalComment.trim() }
      );
      
      if (response.data.success) {
        setEngineerApprovalStatus('REJECTED');
        setShowApprovalSection(false);
        console.log('❌ Inspection result rejected');
      }
    } catch (error: any) {
      console.error('❌ Failed to reject:', error);
      alert(error.response?.data?.error || 'Failed to reject inspection result');
    } finally {
      setApprovingCandidate(false);
    }
  };

  const handleDecision = (decision: 'ACCEPT' | 'REJECT') => {
    void onReview(candidate.id, {
      decision,
      comment: comment.trim() || null
    });
  };

  const handleCorrection = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsedValue = value.trim() === '' ? null : Number(value);
    const parsedPage = Number(pageNumber);
    if (
      (parsedValue !== null && !Number.isFinite(parsedValue)) ||
      !Number.isInteger(parsedPage) ||
      parsedPage < 1 ||
      !viewReference.trim()
    ) {
      return;
    }

    const saved = await onReview(candidate.id, {
      decision: 'CORRECT',
      correction: {
        normalizedParameterName: parameterName,
        value: parsedValue,
        unit: unit.trim() || null,
        pageNumber: parsedPage,
        viewReference: viewReference.trim()
      },
      comment: comment.trim() || null
    });
    if (saved) setEditing(false);
  };

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
            Original drawing text · candidate {candidate.candidateIndex + 1}
          </p>
          <h4 className="mt-1 break-words text-lg font-bold text-slate-950 dark:text-white">
            {candidate.originalDimensionText}
          </h4>
        </div>
        <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          {latestReview?.decision || 'UNVERIFIED'}
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950/60">
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
            {latestCorrection ? 'Parameter (Corrected)' : 'AI parameter'}
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-800 dark:text-slate-200">
            {formatParameter(latestCorrection?.normalizedParameterName || candidate.normalizedParameterName)}
          </p>
          {latestCorrection && (
            <p className="mt-1 text-[9px] text-slate-500 line-through">
              AI: {formatParameter(candidate.normalizedParameterName)}
            </p>
          )}
        </div>
        <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950/60">
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
            {latestCorrection ? 'Value (Corrected)' : 'Extracted value'}
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-800 dark:text-slate-200">
            {latestCorrection?.value !== undefined && latestCorrection?.value !== null
              ? String(latestCorrection.value)
              : (candidate.value ?? 'Not extracted')}{' '}
            {latestCorrection?.unit || candidate.unit || ''}
          </p>
          {latestCorrection && (
            <p className="mt-1 text-[9px] text-slate-500 line-through">
              AI: {candidate.value ?? 'Not extracted'} {candidate.unit || ''}
            </p>
          )}
        </div>
        <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950/60">
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
            {latestCorrection ? 'Location (Corrected)' : 'Drawing location'}
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-800 dark:text-slate-200">
            Page {latestCorrection?.pageNumber || candidate.pageNumber} · {latestCorrection?.viewReference || candidate.viewReference || 'Unknown view'}
          </p>
          {latestCorrection && (
            <p className="mt-1 text-[9px] text-slate-500 line-through">
              AI: Page {candidate.pageNumber} · {candidate.viewReference || 'Unknown view'}
            </p>
          )}
        </div>
        <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950/60">
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
            AI confidence
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-800 dark:text-slate-200">
            {(candidate.confidence * 100).toFixed(1)}%
          </p>
        </div>
      </div>

      {/* LIR Specification Section - Always show for observation entry */}
      <div className="mt-4 rounded-lg border-2 border-blue-200 bg-blue-50/50 p-4 dark:border-blue-900 dark:bg-blue-950/20">
        <div className="mb-3 flex items-center justify-between">
          <h5 className="text-[10px] font-bold uppercase tracking-widest text-blue-700 dark:text-blue-300">
            📐 Layout Inspection Report Specifications
          </h5>
          {calculatedTolerance.toleranceType && calculatedTolerance.toleranceType !== 'NONE' && (
            <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[9px] font-bold text-white">
              {getToleranceSymbol(calculatedTolerance.toleranceType)}
            </span>
          )}
        </div>
        
        {/* Show original text as reference */}
        <div className="mb-3 rounded bg-white p-2 dark:bg-slate-950">
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
            Original Dimension Text
          </p>
          <p className="mt-0.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
            {candidate.originalDimensionText}
          </p>
        </div>
          
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg bg-white p-3 dark:bg-slate-950">
              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                Specification Min
              </p>
              <p className="mt-1 text-sm font-bold text-blue-700 dark:text-blue-300">
                {calculatedTolerance.specificationMin !== null && calculatedTolerance.specificationMin !== undefined
                  ? calculatedTolerance.specificationMin.toFixed(4)
                  : '—'}
              </p>
            </div>
            
            <div className="rounded-lg bg-white p-3 dark:bg-slate-950">
              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                Specification Max
              </p>
              <p className="mt-1 text-sm font-bold text-blue-700 dark:text-blue-300">
                {calculatedTolerance.specificationMax !== null && calculatedTolerance.specificationMax !== undefined
                  ? calculatedTolerance.specificationMax.toFixed(4)
                  : '—'}
              </p>
            </div>
            
            <div className="rounded-lg bg-white p-3 dark:bg-slate-950">
              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                Nominal Value
              </p>
              <p className="mt-1 text-sm font-bold text-slate-700 dark:text-slate-300">
                {calculatedTolerance.nominalValue !== null && calculatedTolerance.nominalValue !== undefined
                  ? calculatedTolerance.nominalValue.toFixed(4)
                  : '—'}
              </p>
            </div>
            
            <div className="rounded-lg bg-white p-3 dark:bg-slate-950">
              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                Tolerance Type
              </p>
              <p className="mt-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
                {formatToleranceType(calculatedTolerance.toleranceType)}
              </p>
            </div>
          </div>

          {/* MMR (Measuring Instrument) Selector */}
          <div className="mt-3">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              MMR (Measuring Instrument)
            </label>
            <select
              value={mmr}
              onChange={(e) => handleMmrChange(e.target.value)}
              onBlur={saveObservations}
              className="mt-1 w-full rounded-lg border border-blue-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 outline-none focus:border-blue-600 dark:border-blue-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="">— Select Instrument —</option>
              <option value="Digital Micrometer">Digital Micrometer</option>
              <option value="Digital Vernier">Digital Vernier</option>
              <option value="Profile Projector">Profile Projector</option>
              <option value="Height Gauge">Height Gauge</option>
              <option value="CMM">CMM (Coordinate Measuring Machine)</option>
              <option value="Pin Gauge">Pin Gauge</option>
              <option value="Thread Gauge">Thread Gauge</option>
              <option value="Angle Gauge">Angle Gauge</option>
              <option value="Radius Gauge">Radius Gauge</option>
              <option value="Visual Inspection">Visual Inspection</option>
            </select>
          </div>

          {/* Observation Entry Section */}
          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Observations (Actual Measurements)
              </label>
              <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                evaluationStatus === 'OK' 
                  ? 'bg-green-600 text-white' 
                  : evaluationStatus === 'NOT_OK'
                  ? 'bg-red-600 text-white'
                  : evaluationStatus === 'PARTIAL'
                  ? 'bg-yellow-600 text-white'
                  : 'bg-gray-400 text-white'
              }`}>
                {evaluationStatus}
              </span>
            </div>
            
            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((num) => {
                const obsKey = `observation${num}` as keyof typeof observations;
                const obsValue = observations[obsKey];
                
                return (
                  <div key={num}>
                    <label className="mb-1 block text-[9px] font-semibold text-slate-500">
                      Obs {num}
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder="—"
                      value={obsValue !== null ? obsValue : ''}
                      onChange={(e) => handleObservationChange(num, e.target.value)}
                      onBlur={saveObservations}
                      disabled={savingObservations}
                      className="w-full rounded border border-blue-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-900 outline-none focus:border-blue-600 disabled:opacity-50 dark:border-blue-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                );
              })}
            </div>
            
            <div className="mt-2 flex items-center justify-between">
              <p className="text-[9px] text-slate-500">
                Enter up to 5 actual measurement readings. Evaluation calculated automatically.
              </p>
              {savingObservations && (
                <span className="flex items-center gap-1 text-[9px] text-blue-600">
                  <LoaderCircle className="h-3 w-3 animate-spin" />
                  Saving...
                </span>
              )}
            </div>
          </div>
        </div>

      {/* Engineer Approval Section */}
      <div className="mt-4 rounded-lg border-2 border-purple-200 bg-purple-50/50 p-4 dark:border-purple-900 dark:bg-purple-950/20">
          <div className="mb-3 flex items-center justify-between">
            <h5 className="text-[10px] font-bold uppercase tracking-widest text-purple-700 dark:text-purple-300">
              👨‍💼 Engineer Approval
            </h5>
            <span className={`rounded-full px-2.5 py-0.5 text-[9px] font-bold ${
              engineerApprovalStatus === 'APPROVED' 
                ? 'bg-green-600 text-white' 
                : engineerApprovalStatus === 'REJECTED'
                ? 'bg-red-600 text-white'
                : 'bg-gray-400 text-white'
            }`}>
              {engineerApprovalStatus}
            </span>
          </div>

          {/* Show approval info if already approved/rejected */}
          {engineerApprovalStatus !== 'PENDING' && (
            <div className="rounded-lg bg-white p-3 dark:bg-slate-950">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                    {engineerApprovalStatus === 'APPROVED' ? 'Approved' : 'Rejected'} by
                  </p>
                  <p className="mt-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {candidate.engineerApprovedBy || 'Unknown'}
                  </p>
                  {candidate.engineerApprovedAt && (
                    <p className="mt-1 text-[9px] text-slate-500">
                      {new Date(candidate.engineerApprovedAt).toLocaleString()}
                    </p>
                  )}
                </div>
              </div>
              
              {candidate.engineerComment && (
                <div className="mt-3">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                    Comment
                  </p>
                  <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                    {candidate.engineerComment}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Approval actions (only for ENGINEER/ADMIN and if PENDING) */}
          {canReview && engineerApprovalStatus === 'PENDING' && (
            <div className="mt-3">
              {!showApprovalSection ? (
                <button
                  onClick={() => setShowApprovalSection(true)}
                  disabled={evaluationStatus === 'PENDING'}
                  className="w-full rounded-lg bg-purple-600 px-4 py-2 text-xs font-bold text-white hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {evaluationStatus === 'PENDING' 
                    ? 'Complete observations first to enable approval'
                    : 'Review & Approve/Reject'}
                </button>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                      Comment (optional for approval, required for rejection)
                    </label>
                    <textarea
                      value={approvalComment}
                      onChange={(e) => setApprovalComment(e.target.value)}
                      placeholder="Add your review comment here..."
                      rows={3}
                      className="w-full rounded-lg border border-purple-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-purple-600 dark:border-purple-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={handleApprove}
                      disabled={approvingCandidate}
                      className="flex-1 rounded-lg bg-green-600 px-4 py-2 text-xs font-bold text-white hover:bg-green-700 disabled:opacity-50 flex items-center justify-center gap-1"
                    >
                      {approvingCandidate ? (
                        <>
                          <LoaderCircle className="h-3 w-3 animate-spin" />
                          Processing...
                        </>
                      ) : (
                        <>
                          <Check className="h-3 w-3" />
                          Approve
                        </>
                      )}
                    </button>
                    
                    <button
                      onClick={handleReject}
                      disabled={approvingCandidate}
                      className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50 flex items-center justify-center gap-1"
                    >
                      {approvingCandidate ? (
                        <>
                          <LoaderCircle className="h-3 w-3 animate-spin" />
                          Processing...
                        </>
                      ) : (
                        <>
                          <X className="h-3 w-3" />
                          Reject
                        </>
                      )}
                    </button>
                    
                    <button
                      onClick={() => {
                        setShowApprovalSection(false);
                        setApprovalComment('');
                      }}
                      disabled={approvingCandidate}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
            AI explanation · {candidate.source}
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-700 dark:text-slate-300">
            {candidate.explanation}
          </p>
          <details className="mt-2">
            <summary className="cursor-pointer text-[10px] font-semibold text-cyan-700 dark:text-cyan-400">
              Show source location evidence
            </summary>
            <pre className="mt-2 max-h-36 overflow-auto rounded bg-slate-50 p-2 text-[10px] text-slate-600 dark:bg-slate-950 dark:text-slate-400">
              {JSON.stringify(candidate.location, null, 2)}
            </pre>
          </details>
        </div>

        <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
            Human review
          </p>
          {latestCorrection ? (
            <p className="mt-1 text-xs leading-5 text-slate-700 dark:text-slate-300">
              Corrected interpretation: {formatParameter(latestCorrection.normalizedParameterName)}
              {' · '}
              {latestCorrection.value ?? 'Not extracted'} {latestCorrection.unit || ''}
              {' · Page '}
              {latestCorrection.pageNumber} · {latestCorrection.viewReference}
            </p>
          ) : (
            <p className="mt-1 text-xs text-slate-500">
              No human correction is recorded. AI output remains unchanged.
            </p>
          )}
          {latestReview?.comment && (
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
              {latestReview.comment}
            </p>
          )}
          {candidate.reviews.length > 0 && (
            <details className="mt-2">
              <summary className="cursor-pointer text-[10px] font-semibold text-cyan-700 dark:text-cyan-400">
                Review history ({candidate.reviews.length})
              </summary>
              <ul className="mt-2 space-y-2">
                {candidate.reviews.map((review) => (
                  <li
                    key={review.id}
                    className="border-l-2 border-cyan-500 pl-2 text-[10px] text-slate-600 dark:text-slate-400"
                  >
                    {review.decision} · {review.reviewer.name} ·{' '}
                    {new Date(review.createdAt).toLocaleString()}
                    {review.comment ? <span className="block">{review.comment}</span> : null}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      </div>

      {canReview && (
        <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
          <label className="block">
            <span className="mb-1 block text-[10px] font-semibold text-slate-600 dark:text-slate-400">
              Review note (optional)
            </span>
            <input
              value={comment}
              maxLength={2000}
              onChange={(event) => setComment(event.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-cyan-600 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </label>

          {editing ? (
            <form onSubmit={handleCorrection} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                Parameter
                <select
                  value={parameterName}
                  onChange={(event) => setParameterName(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {parameterNames.map((name) => (
                    <option key={name} value={name}>{formatParameter(name)}</option>
                  ))}
                </select>
              </label>
              <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                Value
                <input
                  type="number"
                  step="any"
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </label>
              <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                Unit
                <input
                  value={unit}
                  onChange={(event) => setUnit(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </label>
              <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                Page
                <input
                  type="number"
                  min={1}
                  value={pageNumber}
                  onChange={(event) => setPageNumber(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </label>
              <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                View
                <input
                  value={viewReference}
                  onChange={(event) => setViewReference(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </label>
              <div className="flex gap-2 sm:col-span-2 lg:col-span-5">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" /> Save correction
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  <X className="h-3.5 w-3.5" /> Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDecision('ACCEPT')}
                className="rounded-lg border border-emerald-300 px-3 py-2 text-xs font-bold text-emerald-800 disabled:opacity-50 dark:border-emerald-900 dark:text-emerald-300"
              >
                Accept interpretation
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setEditing(true)}
                className="rounded-lg border border-cyan-300 px-3 py-2 text-xs font-bold text-cyan-800 disabled:opacity-50 dark:border-cyan-900 dark:text-cyan-300"
              >
                Correct interpretation
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDecision('REJECT')}
                className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-bold text-rose-800 disabled:opacity-50 dark:border-rose-900 dark:text-rose-300"
              >
                Reject interpretation
              </button>
              {busy && <LoaderCircle className="h-4 w-4 animate-spin text-cyan-700" />}
            </div>
          )}
        </div>
      )}
    </article>
  );
};

interface SksEngineeringAnalysisPanelProps {
  session: SksWorkspaceSession | null;
}

export const SksEngineeringAnalysisPanel: React.FC<SksEngineeringAnalysisPanelProps> = ({
  session
}) => {
  const navigate = useNavigate();
  const role = useAuthStore((state) => state.user?.role);
  const canRunAnalysis = ['INSPECTOR', 'ENGINEER', 'ADMIN'].includes(role || '');
  const canReview = ['ENGINEER', 'ADMIN'].includes(role || '');
  const [pageNumber, setPageNumber] = useState(1);
  const [extractionMode, setExtractionMode] = useState('auto');
  const [runs, setRuns] = useState<EngineeringAnalysisRunSummary[]>([]);
  const [selectedRunId, setSelectedRunId] = useState('');
  const [run, setRun] = useState<EngineeringAnalysisRun | null>(null);
  const [loadingRuns, setLoadingRuns] = useState(false);
  const [loadingRun, setLoadingRun] = useState(false);
  const [startingRun, setStartingRun] = useState(false);
  const [reviewingCandidateId, setReviewingCandidateId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exportingRun, setExportingRun] = useState(false);
  const [showLirDialog, setShowLirDialog] = useState(false);

  const loadRun = async (runId: string) => {
    const response = await api.get(`/sks/workspaces/analysis-runs/${encodeURIComponent(runId)}`);
    setRun(response.data.run);
  };

  const exportToExcel = async (format: 'sks' | 'standard' = 'sks') => {
    if (!selectedRunId) return;
    setExportingRun(true);
    setError(null);
    try {
      const response = await api.get(
        `/sks/workspaces/analysis-runs/${encodeURIComponent(selectedRunId)}/export?format=${format}`,
        { 
          responseType: 'blob',
          headers: {
            'Accept': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          }
        }
      );
      
      // Create blob with proper Excel MIME type
      const blob = new Blob([response.data], { 
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      
      // Extract filename from Content-Disposition header or create a default
      const contentDisposition = response.headers['content-disposition'];
      let fileName = `Engineering_Analysis_${format.toUpperCase()}_${Date.now()}.xlsx`;
      if (contentDisposition) {
        const fileNameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
        if (fileNameMatch && fileNameMatch[1]) {
          fileName = fileNameMatch[1].replace(/['"]/g, '');
        }
      }
      
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      
      // Cleanup
      setTimeout(() => {
        link.remove();
        window.URL.revokeObjectURL(url);
      }, 100);
    } catch (requestError) {
      console.error('Export error:', requestError);
      setError(getErrorMessage(requestError));
    } finally {
      setExportingRun(false);
    }
  };

  const viewAllOnDrawing = () => {
    if (!run || !session) return;
    
    // Check if drawing data exists
    if (!session.drawing) {
      setError('Drawing information not available');
      return;
    }
    
    console.log('Navigating to drawing view with:', {
      runId: run.id,
      drawing: session.drawing,
      candidatesCount: run.candidates.length
    });
    
    navigate(`/sks/engineering-analysis/${run.id}/interactive-workspace`, {
      state: {
        candidates: run.candidates,
        drawingId: session.drawing.id,
        drawingName: session.drawing.name || session.name,
        drawingUrl: session.drawing.filePath,
        returnPath: `/sks-workspace?sessionId=${session.id}`
      }
    });
  };

  useEffect(() => {
    let active = true;
    setRuns([]);
    setRun(null);
    setSelectedRunId('');
    setError(null);
    if (!session) return () => { active = false; };

    setLoadingRuns(true);
    api.get(
      `/sks/workspaces/session/${encodeURIComponent(session.id)}/analysis-runs`
    ).then((response) => {
      if (!active) return;
      const nextRuns = response.data.runs as EngineeringAnalysisRunSummary[];
      setRuns(nextRuns);
      setSelectedRunId(nextRuns[0]?.id || '');
    }).catch((requestError: unknown) => {
      if (active) setError(getErrorMessage(requestError));
    }).finally(() => {
      if (active) setLoadingRuns(false);
    });
    return () => { active = false; };
  }, [session?.id]);

  useEffect(() => {
    let active = true;
    setRun(null);
    if (!selectedRunId) return () => { active = false; };
    setLoadingRun(true);
    api.get(`/sks/workspaces/analysis-runs/${encodeURIComponent(selectedRunId)}`)
      .then((response) => {
        if (active) setRun(response.data.run);
      })
      .catch((requestError: unknown) => {
        if (active) setError(getErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoadingRun(false);
      });
    return () => { active = false; };
  }, [selectedRunId]);

  const startAnalysis = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!session) return;
    setStartingRun(true);
    setError(null);
    try {
      const response = await api.post(
        `/sks/workspaces/session/${encodeURIComponent(session.id)}/analysis-runs`,
        { pageNumber, extractionMode }
      );
      const createdRun = response.data.run as EngineeringAnalysisRun;
      setRuns((current) => [
        {
          id: createdRun.id,
          pageNumber: createdRun.pageNumber,
          extractionMode: createdRun.extractionMode,
          createdAt: createdRun.createdAt,
          candidateCount: createdRun.candidates.length,
          initiatedBy: createdRun.initiatedBy
        },
        ...current.filter((item) => item.id !== createdRun.id)
      ].slice(0, 25));
      setSelectedRunId(createdRun.id);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setStartingRun(false);
    }
  };

  const reviewCandidate = async (
    candidateId: string,
    submission: ReviewSubmission
  ): Promise<boolean> => {
    if (!run) return false;
    setReviewingCandidateId(candidateId);
    setError(null);
    try {
      await api.post(
        `/sks/workspaces/analysis-candidates/${encodeURIComponent(candidateId)}/reviews`,
        submission
      );
      await loadRun(run.id);
      return true;
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      return false;
    } finally {
      setReviewingCandidateId(null);
    }
  };

  if (!session) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
          Start or select an SKS session to analyze its drawing.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <header className="border-b border-slate-100 p-5 dark:border-slate-800 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-700 dark:text-cyan-400">
              Engineering intelligence · persisted per SKS session
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-950 dark:text-white">
              Drawing analysis and human review
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-400">
              Analysis runs, original extraction evidence, and AI output are retained separately
              from append-only review decisions. AI interpretations do not approve specifications,
              tolerances, inspection methods, or inspection results.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5" /> AI results require review
          </span>
        </div>
      </header>

      {error && (
        <div role="alert" className="mx-5 mt-5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200 sm:mx-7">
          {error}
        </div>
      )}

      <div className="grid gap-5 p-5 lg:grid-cols-[minmax(280px,0.65fr)_minmax(0,1.35fr)] sm:p-7">
        <aside className="space-y-4">
          <form onSubmit={startAnalysis} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-widest text-slate-700 dark:text-slate-300">
              Start analysis
            </h3>
            <label className="mt-4 block text-[10px] font-semibold text-slate-600 dark:text-slate-400">
              Drawing page
              <input
                type="number"
                min={1}
                max={session.drawing?.pageCount || undefined}
                value={pageNumber}
                onChange={(event) => setPageNumber(Number(event.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </label>
            <label className="mt-3 block text-[10px] font-semibold text-slate-600 dark:text-slate-400">
              Existing extraction mode
              <select
                value={extractionMode}
                onChange={(event) => setExtractionMode(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="auto">Automatic</option>
                <option value="vector">Vector</option>
                <option value="non-vector">Scanned / non-vector</option>
                <option value="ai">AI-assisted extraction</option>
              </select>
            </label>
            <button
              type="submit"
              disabled={!canRunAnalysis || startingRun}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-700 px-3 py-2.5 text-xs font-bold text-white hover:bg-cyan-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {startingRun ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              {startingRun ? 'Analyzing drawing…' : 'Analyze and save run'}
            </button>
            {!canRunAnalysis && (
              <p className="mt-2 text-[10px] text-slate-500">
                Your role is read-only for analysis.
              </p>
            )}
          </form>

          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-700 dark:text-slate-300">
                Saved runs
              </h3>
              {loadingRuns && <LoaderCircle className="h-4 w-4 animate-spin text-cyan-700" />}
            </div>
            {runs.length > 0 ? (
              <select
                value={selectedRunId}
                onChange={(event) => setSelectedRunId(event.target.value)}
                className="mt-3 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {runs.map((item) => (
                  <option key={item.id} value={item.id}>
                    {new Date(item.createdAt).toLocaleString()} · page {item.pageNumber} · {item.candidateCount} candidates
                  </option>
                ))}
              </select>
            ) : (
              <p className="mt-3 text-xs leading-5 text-slate-500">
                No saved analysis runs for this session yet.
              </p>
            )}
            {run && (
              <p className="mt-2 text-[10px] text-slate-500">
                Initiated by {run.initiatedBy.name} · mode {run.extractionMode}
              </p>
            )}
            {run && (
              <div className="mt-3 space-y-2">
                <button
                  onClick={viewAllOnDrawing}
                  disabled={!run.candidates.length}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-purple-300 bg-purple-50 px-3 py-2 text-xs font-bold text-purple-800 hover:bg-purple-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-purple-900 dark:bg-purple-950/30 dark:text-purple-300 dark:hover:bg-purple-950/50"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                  View All on Drawing ({run.candidates.length})
                </button>
                <button
                  onClick={() => exportToExcel('sks')}
                  disabled={exportingRun}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-300 bg-cyan-50 px-3 py-2 text-xs font-bold text-cyan-800 hover:bg-cyan-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-cyan-900 dark:bg-cyan-950/30 dark:text-cyan-300 dark:hover:bg-cyan-950/50"
                >
                  {exportingRun ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  {exportingRun ? 'Exporting...' : 'Export to Excel (SKS Format)'}
                </button>
                <button
                  onClick={() => exportToExcel('standard')}
                  disabled={exportingRun}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Download className="h-4 w-4" />
                  Export to Excel (Standard Format)
                </button>
                <button
                  onClick={() => setShowLirDialog(true)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border-2 border-blue-500 bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <FileText className="h-4 w-4" />
                  Generate LIR Report (PDF + Excel)
                </button>
              </div>
            )}
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[10px] leading-5 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Only ENGINEER and ADMIN roles can record ACCEPT, CORRECT, or REJECT reviews.</span>
          </div>
        </aside>

        <div className="min-w-0 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-xs font-bold uppercase tracking-widest text-slate-700 dark:text-slate-300">
              Detected characteristics
            </h3>
            {loadingRun && <LoaderCircle className="h-4 w-4 animate-spin text-cyan-700" />}
          </div>
          {run?.candidates.length ? (
            run.candidates.map((candidate) => (
              <CandidateCard
                key={candidate.id}
                candidate={candidate}
                canReview={canReview}
                busy={reviewingCandidateId === candidate.id}
                onReview={reviewCandidate}
              />
            ))
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                {loadingRun ? 'Loading saved analysis…' : 'No candidates in this run'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Start an analysis or select a previous run to inspect its evidence.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* LIR Report Generation Dialog */}
      {showLirDialog && session && selectedRunId && (
        <EngineeringAnalysisLirDialog
          analysisRunId={selectedRunId}
          workspaceId={session.id}
          onClose={() => setShowLirDialog(false)}
        />
      )}
    </section>
  );
};
