/**
 * Phase 3C: Mapping Review Dialog
 * Displays mapping details, explanation editing (ENGINEER/ADMIN), append-only review
 * history, review submission (CONFIRM/REJECT/REQUEST_CLARIFICATION), and safe deletion.
 */

import React, { useEffect, useState } from 'react';
import {
  X,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  MessageSquare,
  Clock,
  ArrowRight,
  Pencil,
  Save,
  Trash2
} from 'lucide-react';
import {
  Characteristic,
  CharacteristicMapping,
  CharacteristicMappingReview,
  MappingReviewInput,
  ReviewDecision
} from '../../types/characteristicMapping';
import {
  createMappingReview,
  deleteCharacteristicMapping,
  listMappingReviews,
  updateCharacteristicMapping
} from '../../services/characteristicMappingApi';
import { getApiErrorMessage } from '../../utils/characteristicMappingHelpers';

interface MappingReviewDialogProps {
  workspaceId: string;
  mapping: CharacteristicMapping;
  fromCharacteristic: Characteristic;
  toCharacteristic: Characteristic;
  canReview: boolean;
  canDelete: boolean;
  onClose: () => void;
  onReviewed: () => void;
}

export const MappingReviewDialog: React.FC<MappingReviewDialogProps> = ({
  workspaceId,
  mapping,
  fromCharacteristic,
  toCharacteristic,
  canReview,
  canDelete,
  onClose,
  onReviewed
}) => {
  const [reviews, setReviews] = useState<CharacteristicMappingReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Edit explanation state (ENGINEER/ADMIN)
  const [editingExplanation, setEditingExplanation] = useState(false);
  const [explanationDraft, setExplanationDraft] = useState(mapping.explanation || '');
  const [currentExplanation, setCurrentExplanation] = useState(mapping.explanation || '');

  // Review form
  const [decision, setDecision] = useState<ReviewDecision>('CONFIRM');
  const [comment, setComment] = useState('');
  const [correction, setCorrection] = useState('');

  useEffect(() => {
    async function loadReviews() {
      setLoading(true);
      setError(null);

      try {
        const response = await listMappingReviews(workspaceId, mapping.id);
        setReviews(response.reviews);
      } catch (err) {
        setError(getApiErrorMessage(err, 'Failed to load review history.'));
      } finally {
        setLoading(false);
      }
    }

    void loadReviews();
  }, [workspaceId, mapping.id]);

  const handleSaveExplanation = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await updateCharacteristicMapping(workspaceId, mapping.id, {
        explanation: explanationDraft.trim()
      });
      setCurrentExplanation(res.mapping.explanation || '');
      setEditingExplanation(false);
      onReviewed();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update mapping explanation.'));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteMapping = async () => {
    const confirmMsg =
      mapping.status === 'CONFIRMED'
        ? 'This mapping is CONFIRMED. Deleting it will permanently remove it and its review history. Continue?'
        : 'Delete this mapping?';
    if (!window.confirm(confirmMsg)) return;

    setBusy(true);
    setError(null);
    try {
      await deleteCharacteristicMapping(workspaceId, mapping.id);
      onReviewed();
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete mapping.'));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();

    setBusy(true);
    setError(null);

    try {
      const input: MappingReviewInput = {
        decision,
        comment: comment.trim() || null,
        correction: decision === 'REJECT' ? correction.trim() || null : null
      };

      await createMappingReview(workspaceId, mapping.id, input);
      onReviewed();
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to submit review.'));
    } finally {
      setBusy(false);
    }
  };

  const getDecisionIcon = (dec: string) => {
    switch (dec) {
      case 'CONFIRM':
        return <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />;
      case 'REJECT':
        return <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />;
      case 'REQUEST_CLARIFICATION':
        return <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" />;
      default:
        return <Clock className="h-4 w-4 text-slate-400" />;
    }
  };

  const getDecisionColor = (dec: string) => {
    switch (dec) {
      case 'CONFIRM':
        return 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200';
      case 'REJECT':
        return 'border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200';
      case 'REQUEST_CLARIFICATION':
        return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200';
      default:
        return 'border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-200';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Mapping Review</h3>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {mapping.status}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {mapping.mappingType.replace(/_/g, ' ')} · Created by{' '}
              {mapping.createdBy?.name || 'Unknown'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {canDelete && (
              <button
                type="button"
                disabled={busy}
                onClick={handleDeleteMapping}
                className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="space-y-6 p-6">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
              {error}
            </div>
          )}

          {/* Mapped Characteristics */}
          <div>
            <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
              Mapped Characteristics
            </h4>
            <div className="grid gap-4 lg:grid-cols-[1fr_auto_1fr]">
              {[fromCharacteristic, toCharacteristic].map((char, index) => (
                <React.Fragment key={char.id}>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                    <div className="mb-2 inline-flex rounded-full bg-cyan-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300">
                      {char.sourceType}
                    </div>
                    {char.characteristicNumber && (
                      <p className="text-xs font-bold text-slate-500">
                        #{char.characteristicNumber}
                      </p>
                    )}
                    <h5 className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                      {char.description}
                    </h5>
                    {char.specification && (
                      <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                        {char.specification}
                        {char.unit && ` ${char.unit}`}
                      </p>
                    )}
                    <p className="mt-2 text-[10px] text-slate-500">
                      {char.source?.documentName || 'Source'}
                      {char.pageReference ? ` · Page ${char.pageReference}` : ''}
                      {char.locationReference ? ` · ${char.locationReference}` : ''}
                    </p>
                  </div>
                  {index === 0 && (
                    <div className="flex items-center justify-center">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-600">
                        <ArrowRight className="h-5 w-5 text-white" />
                      </div>
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>

            {/* Explanation (editable by ENGINEER/ADMIN) */}
            <div className="mt-4 rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <MessageSquare className="h-3.5 w-3.5" />
                  Mapping Explanation
                </div>
                {canReview && !editingExplanation && (
                  <button
                    type="button"
                    onClick={() => setEditingExplanation(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-700 hover:underline dark:text-cyan-400"
                  >
                    <Pencil className="h-3 w-3" /> Edit
                  </button>
                )}
              </div>
              {editingExplanation ? (
                <div className="mt-2 space-y-2">
                  <textarea
                    value={explanationDraft}
                    onChange={(e) => setExplanationDraft(e.target.value)}
                    rows={2}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    disabled={busy}
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setExplanationDraft(currentExplanation);
                        setEditingExplanation(false);
                      }}
                      className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleSaveExplanation}
                      className="inline-flex items-center gap-1 rounded-lg bg-cyan-600 px-3 py-1 text-xs font-semibold text-white hover:bg-cyan-700 disabled:opacity-50"
                    >
                      <Save className="h-3 w-3" /> Save
                    </button>
                  </div>
                </div>
              ) : (
                <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                  {currentExplanation || 'No explanation provided.'}
                </p>
              )}
            </div>
          </div>

          {/* Review History */}
          <div>
            <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
              Append-Only Review History ({reviews.length})
            </h4>
            {loading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-cyan-600" />
              </div>
            ) : reviews.length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-center dark:border-slate-800 dark:bg-slate-950/60">
                <Clock className="mx-auto h-8 w-8 text-slate-400" />
                <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
                  No reviews yet
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  This mapping is awaiting engineering review
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {reviews.map((review) => (
                  <div
                    key={review.id}
                    className={`rounded-lg border p-4 ${getDecisionColor(review.decision)}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        {getDecisionIcon(review.decision)}
                        <div>
                          <p className="text-xs font-bold">
                            {review.decision.replace(/_/g, ' ')}
                          </p>
                          <p className="text-[11px] opacity-75">
                            Review #{review.sequence} by {review.reviewer?.name || 'Unknown'}
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] opacity-75">
                        {new Date(review.createdAt).toLocaleString()}
                      </span>
                    </div>
                    {review.comment && <p className="mt-2 text-xs">{review.comment}</p>}
                    {review.correction && (
                      <div className="mt-2 rounded bg-black/5 p-2 dark:bg-white/5">
                        <p className="text-[10px] font-bold uppercase tracking-wider opacity-75">
                          Suggested Correction
                        </p>
                        <p className="mt-1 text-xs">{review.correction}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Review Form (ENGINEER/ADMIN can record append-only reviews at any stage) */}
          {canReview ? (
            <form onSubmit={handleSubmitReview} className="space-y-4 border-t border-slate-200 pt-5 dark:border-slate-800">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Record Review Decision
              </h4>

              <div className="grid gap-2 sm:grid-cols-3">
                {(['CONFIRM', 'REJECT', 'REQUEST_CLARIFICATION'] as const).map((dec) => (
                  <button
                    key={dec}
                    type="button"
                    onClick={() => setDecision(dec)}
                    disabled={busy}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      decision === dec
                        ? 'border-cyan-500 bg-cyan-50 ring-2 ring-cyan-500 dark:bg-cyan-950/40'
                        : 'border-slate-300 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {getDecisionIcon(dec)}
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        {dec.replace(/_/g, ' ')}
                      </span>
                    </div>
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-900 dark:text-white">
                  Comment
                </label>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Explain your review decision..."
                  rows={2}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  disabled={busy}
                />
              </div>

              {decision === 'REJECT' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-900 dark:text-white">
                    Suggested Correction
                  </label>
                  <textarea
                    value={correction}
                    onChange={(e) => setCorrection(e.target.value)}
                    placeholder="Suggest how to fix this mapping..."
                    rows={2}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    disabled={busy}
                  />
                </div>
              )}

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  disabled={busy}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-700 disabled:opacity-50"
                  disabled={busy}
                >
                  {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Submit Review
                </button>
              </div>
            </form>
          ) : (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/40">
              <p className="text-xs text-amber-800 dark:text-amber-200">
                <strong>Note:</strong> Only ENGINEER and ADMIN roles can review, approve, or edit
                mappings.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
