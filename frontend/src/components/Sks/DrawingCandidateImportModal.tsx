/**
 * Phase 3C: Drawing Candidate Import Modal
 * Surfaces Phase 3B Engineering Analysis candidates with full evidence and lets
 * authorized users import them as DRAWING characteristics without losing
 * original text or human review status.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  FileSearch,
  Loader2,
  X,
  XCircle
} from 'lucide-react';
import api from '../../services/api';
import {
  EngineeringAnalysisCandidate,
  EngineeringAnalysisRun,
  EngineeringAnalysisRunSummary,
  SksWorkspaceSession
} from '../../types/sksInspection';
import {
  Characteristic,
  CharacteristicSource
} from '../../types/characteristicMapping';
import {
  createCharacteristic,
  createCharacteristicSource
} from '../../services/characteristicMappingApi';
import {
  getApiErrorMessage,
  getCandidateEngineeringSummary
} from '../../utils/characteristicMappingHelpers';

interface DrawingCandidateImportModalProps {
  workspaceId: string;
  activeSession: SksWorkspaceSession;
  sources: CharacteristicSource[];
  existingCharacteristics: Characteristic[];
  onClose: () => void;
  onImported: () => void;
}

type ReviewFilter = 'ALL' | 'REVIEWED' | 'UNVERIFIED' | 'REJECTED';

export const DrawingCandidateImportModal: React.FC<DrawingCandidateImportModalProps> = ({
  workspaceId,
  activeSession,
  sources,
  existingCharacteristics,
  onClose,
  onImported
}) => {
  const [runs, setRuns] = useState<EngineeringAnalysisRunSummary[]>([]);
  const [selectedRunId, setSelectedRunId] = useState('');
  const [run, setRun] = useState<EngineeringAnalysisRun | null>(null);
  const [loadingRuns, setLoadingRuns] = useState(true);
  const [loadingRun, setLoadingRun] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('ALL');
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<Set<string>>(new Set());

  const importedCandidateIds = useMemo(
    () =>
      new Set(
        existingCharacteristics
          .map((c) => c.drawingCandidateId)
          .filter((id): id is string => Boolean(id))
      ),
    [existingCharacteristics]
  );

  useEffect(() => {
    let active = true;
    setLoadingRuns(true);
    setError(null);

    api
      .get(`/sks/workspaces/session/${encodeURIComponent(activeSession.id)}/analysis-runs`)
      .then((res) => {
        if (!active) return;
        const list = (res.data.runs || []) as EngineeringAnalysisRunSummary[];
        setRuns(list);
        if (list.length > 0) {
          setSelectedRunId(list[0].id);
        }
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err, 'Failed to load engineering analysis runs.'));
      })
      .finally(() => {
        if (active) setLoadingRuns(false);
      });

    return () => {
      active = false;
    };
  }, [activeSession.id]);

  useEffect(() => {
    if (!selectedRunId) {
      setRun(null);
      return;
    }
    let active = true;
    setLoadingRun(true);
    setSelectedCandidateIds(new Set());

    api
      .get(`/sks/workspaces/analysis-runs/${encodeURIComponent(selectedRunId)}`)
      .then((res) => {
        if (active) setRun(res.data.run);
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err, 'Failed to load analysis candidates.'));
      })
      .finally(() => {
        if (active) setLoadingRun(false);
      });

    return () => {
      active = false;
    };
  }, [selectedRunId]);

  const filteredCandidates = useMemo(() => {
    if (!run) return [];
    return run.candidates.filter((c) => {
      const status: string = c.reviews.length > 0 ? c.reviews[0].decision : 'UNVERIFIED';
      if (reviewFilter === 'REVIEWED') return status === 'ACCEPT' || status === 'CORRECT';
      if (reviewFilter === 'UNVERIFIED') return status === 'UNVERIFIED';
      if (reviewFilter === 'REJECTED') return status === 'REJECT';
      return true;
    });
  }, [run, reviewFilter]);

  const toggleCandidate = (candidateId: string) => {
    if (importedCandidateIds.has(candidateId)) return;
    setSelectedCandidateIds((prev) => {
      const next = new Set(prev);
      if (next.has(candidateId)) next.delete(candidateId);
      else next.add(candidateId);
      return next;
    });
  };

  const selectAllReviewedUnimported = () => {
    if (!run) return;
    const eligible = run.candidates.filter((c) => {
      if (importedCandidateIds.has(c.id)) return false;
      const status: string = c.reviews.length > 0 ? c.reviews[0].decision : 'UNVERIFIED';
      return status === 'ACCEPT' || status === 'CORRECT';
    });
    setSelectedCandidateIds(new Set(eligible.map((c) => c.id)));
  };

  const handleImport = async () => {
    if (!run || selectedCandidateIds.size === 0) return;

    setImporting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      let drawingSource = sources.find((s) => s.sourceType === 'DRAWING');
      if (!drawingSource) {
        const created = await createCharacteristicSource(workspaceId, {
          sourceType: 'DRAWING',
          documentName: activeSession.drawing?.name || `${activeSession.partNumber} Drawing`,
          revision: activeSession.revision || null
        });
        drawingSource = created.source;
      }

      const toImport = run.candidates.filter(
        (c) => selectedCandidateIds.has(c.id) && !importedCandidateIds.has(c.id)
      );

      let importedCount = 0;
      const errors: string[] = [];

      for (const candidate of toImport) {
        const summary = getCandidateEngineeringSummary(candidate);
        const specText = candidate.originalDimensionText;

        try {
          await createCharacteristic(workspaceId, {
            sourceId: drawingSource.id,
            sourceType: 'DRAWING',
            characteristicNumber: `D-${candidate.candidateIndex + 1}`,
            description: `${summary.parameterName} (${candidate.originalDimensionText})`,
            specification: specText,
            unit: summary.unit || null,
            pageReference: summary.pageNumber,
            locationReference: summary.viewReference || null,
            drawingCandidateId: candidate.id,
            metadata: {
              analysisRunId: run.id,
              originalDimensionText: candidate.originalDimensionText,
              normalizedParameterName: candidate.normalizedParameterName,
              parsedValue: summary.value,
              confidence: candidate.confidence,
              extractionSource: candidate.source,
              engineeringReviewStatus: summary.reviewStatus,
              hasHumanCorrection: summary.hasHumanCorrection,
              location: candidate.location
            }
          });
          importedCount += 1;
        } catch (err) {
          errors.push(
            `Candidate #${candidate.candidateIndex + 1}: ${getApiErrorMessage(err, 'import failed')}`
          );
        }
      }

      if (importedCount > 0) {
        setSuccessMsg(
          `Imported ${importedCount} drawing characteristic${importedCount !== 1 ? 's' : ''}.`
        );
        setSelectedCandidateIds(new Set());
        onImported();
      }

      if (errors.length > 0) {
        setError(errors.join(' | '));
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to import drawing candidates.'));
    } finally {
      setImporting(false);
    }
  };

  const getReviewBadge = (candidate: EngineeringAnalysisCandidate) => {
    const decision: string =
      candidate.reviews.length > 0 ? candidate.reviews[0].decision : 'UNVERIFIED';
    if (decision === 'ACCEPT') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
          <CheckCircle2 className="h-3 w-3" /> ACCEPT
        </span>
      );
    }
    if (decision === 'CORRECT') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-[10px] font-bold text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300">
          <CheckCircle2 className="h-3 w-3" /> CORRECTED
        </span>
      );
    }
    if (decision === 'REJECT') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-800 dark:bg-red-950/60 dark:text-red-300">
          <XCircle className="h-3 w-3" /> REJECTED
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
        <AlertTriangle className="h-3 w-3" /> UNVERIFIED
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between border-b border-slate-200 p-5 dark:border-slate-800">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Import Drawing Candidates (Phase 3B)
            </h3>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Select analyzed drawing candidates to register as Drawing Characteristics for mapping.
              Original drawing text and engineering review status are preserved.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
              <CheckCircle2 className="h-4 w-4" />
              {successMsg}
            </div>
          )}

          {loadingRuns ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-cyan-600" />
            </div>
          ) : runs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
              <FileSearch className="mx-auto h-10 w-10 text-slate-400" />
              <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                No Engineering Analysis Runs Found
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Run Engineering Analysis in Step 1 first to extract drawing dimension candidates.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Analysis Run:
                  </label>
                  <select
                    value={selectedRunId}
                    onChange={(e) => setSelectedRunId(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {runs.map((r) => (
                      <option key={r.id} value={r.id}>
                        Page {r.pageNumber} · {r.extractionMode} · {r.candidateCount} candidates (
                        {new Date(r.createdAt).toLocaleString()})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(['ALL', 'REVIEWED', 'UNVERIFIED', 'REJECTED'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setReviewFilter(f)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        reviewFilter === f
                          ? 'bg-cyan-600 text-white'
                          : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {f === 'REVIEWED' ? 'ACCEPTED / CORRECTED' : f}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={selectAllReviewedUnimported}
                    className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                  >
                    Select All Accepted/Corrected
                  </button>
                </div>
              </div>

              {loadingRun ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin text-cyan-600" />
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredCandidates.map((candidate) => {
                    const isImported = importedCandidateIds.has(candidate.id);
                    const isSelected = selectedCandidateIds.has(candidate.id);
                    const summary = getCandidateEngineeringSummary(candidate);
                    const isRejected = summary.reviewStatus === 'REJECT';

                    return (
                      <button
                        key={candidate.id}
                        type="button"
                        disabled={isImported}
                        onClick={() => toggleCandidate(candidate.id)}
                        className={`w-full rounded-xl border p-3.5 text-left transition-all ${
                          isImported
                            ? 'cursor-not-allowed border-slate-200 bg-slate-100 opacity-70 dark:border-slate-800 dark:bg-slate-950/50'
                            : isSelected
                            ? 'border-cyan-500 bg-cyan-50 ring-2 ring-cyan-500 dark:bg-cyan-950/30'
                            : 'border-slate-200 bg-white hover:border-cyan-300 dark:border-slate-800 dark:bg-slate-900'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[11px] font-bold text-slate-500">
                                #{candidate.candidateIndex + 1}
                              </span>
                              <span className="text-sm font-bold text-slate-900 dark:text-white">
                                {candidate.originalDimensionText}
                              </span>
                              {getReviewBadge(candidate)}
                              {isImported && (
                                <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                  Already Imported
                                </span>
                              )}
                            </div>

                            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                              <span>
                                <strong>Parameter:</strong> {summary.parameterName}
                              </span>
                              <span>
                                <strong>Parsed:</strong>{' '}
                                {summary.value !== null ? `${summary.value} ${summary.unit || ''}` : 'N/A'}
                              </span>
                              <span>
                                <strong>Page:</strong> {summary.pageNumber}
                                {summary.viewReference ? ` · ${summary.viewReference}` : ''}
                              </span>
                              <span>
                                <strong>Confidence:</strong> {(candidate.confidence * 100).toFixed(0)}%
                              </span>
                            </div>

                            {candidate.explanation && (
                              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                                {candidate.explanation}
                              </p>
                            )}
                            {isRejected && !isImported && (
                              <p className="mt-1 text-[11px] font-semibold text-red-600 dark:text-red-400">
                                Note: This candidate was rejected during Engineering Analysis review.
                              </p>
                            )}
                          </div>

                          {isSelected && (
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-600 text-white">
                              <Check className="h-3 w-3" />
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 p-4 dark:border-slate-800">
          <span className="text-xs text-slate-600 dark:text-slate-400">
            {selectedCandidateIds.size} candidate{selectedCandidateIds.size !== 1 ? 's' : ''} selected
          </span>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={importing}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleImport}
              disabled={importing || selectedCandidateIds.size === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-700 disabled:opacity-50"
            >
              {importing && <Loader2 className="h-4 w-4 animate-spin" />}
              Import Selected ({selectedCandidateIds.size})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
