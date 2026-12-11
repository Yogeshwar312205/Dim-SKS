/**
 * Phase 3C: Characteristic Source Manager
 * Manage source documents (list, create, delete) and add individual characteristics
 * tied to an explicit matching source document.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { X, Plus, Loader2, FileText, CheckCircle2, Trash2, FolderOpen } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import {
  CharacteristicSource,
  CharacteristicSourceInput,
  CharacteristicInput,
  SourceType,
  CharacteristicSourceType
} from '../../types/characteristicMapping';
import {
  createCharacteristicSource,
  createCharacteristic,
  deleteCharacteristicSource
} from '../../services/characteristicMappingApi';
import { getApiErrorMessage } from '../../utils/characteristicMappingHelpers';

interface CharacteristicSourceManagerProps {
  workspaceId: string;
  sources: CharacteristicSource[];
  initialTab?: 'list' | 'source' | 'characteristic';
  initialSourceType?: CharacteristicSourceType;
  onClose: () => void;
  onSourceChanged: () => void;
  onCharacteristicCreated: () => void;
}

export const CharacteristicSourceManager: React.FC<CharacteristicSourceManagerProps> = ({
  workspaceId,
  sources,
  initialTab = 'source',
  initialSourceType = 'NOMENCLATURE',
  onClose,
  onSourceChanged,
  onCharacteristicCreated
}) => {
  const { user } = useAuthStore();
  const [step, setStep] = useState<'list' | 'source' | 'characteristic'>(initialTab);
  const [selectedSourceId, setSelectedSourceId] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [deletingSourceId, setDeletingSourceId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Source form
  const [sourceType, setSourceType] = useState<SourceType>(initialSourceType);
  const [documentName, setDocumentName] = useState('');
  const [revision, setRevision] = useState('');

  // Characteristic form
  const [charSourceType, setCharSourceType] = useState<CharacteristicSourceType>(initialSourceType);
  const [charNumber, setCharNumber] = useState('');
  const [description, setDescription] = useState('');
  const [specification, setSpecification] = useState('');
  const [unit, setUnit] = useState('');
  const [pageReference, setPageReference] = useState('');
  const [locationReference, setLocationReference] = useState('');

  const eligibleSources = useMemo(
    () =>
      sources.filter(
        (s) => s.sourceType === charSourceType || s.sourceType === 'MANUAL'
      ),
    [sources, charSourceType]
  );

  // Keep selectedSourceId aligned with eligibleSources when switching characteristic type
  useEffect(() => {
    if (eligibleSources.length === 0) {
      setSelectedSourceId('');
      return;
    }
    const stillValid = eligibleSources.some((s) => s.id === selectedSourceId);
    if (!stillValid) {
      const exactMatch = eligibleSources.find((s) => s.sourceType === charSourceType);
      setSelectedSourceId((exactMatch || eligibleSources[0]).id);
    }
  }, [eligibleSources, selectedSourceId, charSourceType]);

  const handleCreateSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!documentName.trim()) {
      setError('Document name is required.');
      return;
    }

    setBusy(true);
    setError(null);
    setSuccess(null);

    try {
      const input: CharacteristicSourceInput = {
        sourceType,
        documentName: documentName.trim(),
        revision: revision.trim() || null
      };

      const response = await createCharacteristicSource(workspaceId, input);
      setSuccess(response.message);
      setDocumentName('');
      setRevision('');
      setCharSourceType(sourceType === 'MANUAL' ? 'NOMENCLATURE' : sourceType);
      setSelectedSourceId(response.source.id);
      onSourceChanged();
      setStep('characteristic');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to create source.'));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteSource = async (source: CharacteristicSource) => {
    const count = source._count?.characteristics || 0;
    const confirmed = window.confirm(
      `Delete source "${source.documentName}"?${
        count > 0
          ? ` This will permanently delete ${count} characteristic(s) and their mappings.`
          : ''
      }`
    );
    if (!confirmed) return;

    setDeletingSourceId(source.id);
    setError(null);
    setSuccess(null);

    try {
      const res = await deleteCharacteristicSource(workspaceId, source.id);
      setSuccess(res.message);
      if (selectedSourceId === source.id) {
        setSelectedSourceId('');
      }
      onSourceChanged();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete characteristic source.'));
    } finally {
      setDeletingSourceId(null);
    }
  };

  const handleCreateCharacteristic = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedSourceId) {
      setError(`Please create or select a ${charSourceType} (or MANUAL) source document first.`);
      return;
    }

    if (!description.trim()) {
      setError('Description is required.');
      return;
    }

    const parsedPage = pageReference.trim() ? parseInt(pageReference, 10) : null;
    if (parsedPage !== null && (!Number.isInteger(parsedPage) || parsedPage < 1)) {
      setError('Page reference must be a positive integer.');
      return;
    }

    setBusy(true);
    setError(null);
    setSuccess(null);

    try {
      const input: CharacteristicInput = {
        sourceId: selectedSourceId,
        sourceType: charSourceType,
        characteristicNumber: charNumber.trim() || null,
        description: description.trim(),
        specification: specification.trim() || null,
        unit: unit.trim() || null,
        pageReference: parsedPage,
        locationReference: locationReference.trim() || null,
        metadata: {}
      };

      const response = await createCharacteristic(workspaceId, input);
      setSuccess(response.message);

      setCharNumber('');
      setDescription('');
      setSpecification('');
      setUnit('');
      setPageReference('');
      setLocationReference('');

      onCharacteristicCreated();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to create characteristic.'));
    } finally {
      setBusy(false);
    }
  };

  const canDeleteSource = (source: CharacteristicSource) => {
    if (!user) return false;
    return user.role === 'ADMIN' || source.uploadedById === user.id;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 p-5 dark:border-slate-800">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Source & Characteristic Manager
            </h3>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Manage Part Nomenclature, LIR, Drawing, or Manual source documents and characteristics.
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

        {/* Tab Selector */}
        <div className="grid grid-cols-3 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setStep('list');
            }}
            className={`px-3 py-3 text-xs font-semibold transition-colors ${
              step === 'list'
                ? 'border-b-2 border-cyan-600 text-cyan-600'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <FolderOpen className="mx-auto mb-1 h-4 w-4" />
            Sources ({sources.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setStep('source');
            }}
            className={`px-3 py-3 text-xs font-semibold transition-colors ${
              step === 'source'
                ? 'border-b-2 border-cyan-600 text-cyan-600'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <FileText className="mx-auto mb-1 h-4 w-4" />
            New Source
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setStep('characteristic');
            }}
            disabled={sources.length === 0}
            className={`px-3 py-3 text-xs font-semibold transition-colors disabled:opacity-50 ${
              step === 'characteristic'
                ? 'border-b-2 border-cyan-600 text-cyan-600'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Plus className="mx-auto mb-1 h-4 w-4" />
            Add Characteristic
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {success}
            </div>
          )}

          {step === 'list' && (
            <div className="space-y-3">
              {sources.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    No source documents registered yet
                  </p>
                  <button
                    type="button"
                    onClick={() => setStep('source')}
                    className="mt-3 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-700"
                  >
                    Create First Source
                  </button>
                </div>
              ) : (
                sources.map((src) => (
                  <div
                    key={src.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-cyan-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300">
                          {src.sourceType}
                        </span>
                        <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                          {src.documentName}
                        </p>
                        {src.revision && (
                          <span className="text-xs text-slate-500">({src.revision})</span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {src._count?.characteristics ?? 0} characteristic(s) · Added by{' '}
                        {src.uploadedBy?.name || 'Unknown'} on{' '}
                        {new Date(src.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCharSourceType(
                            src.sourceType === 'MANUAL' ? 'NOMENCLATURE' : src.sourceType
                          );
                          setSelectedSourceId(src.id);
                          setStep('characteristic');
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        + Add Item
                      </button>
                      {canDeleteSource(src) && (
                        <button
                          type="button"
                          disabled={deletingSourceId === src.id}
                          onClick={() => handleDeleteSource(src)}
                          title="Delete source"
                          className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40"
                        >
                          {deletingSourceId === src.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {step === 'source' && (
            <form onSubmit={handleCreateSource} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-900 dark:text-white">
                  Source Type
                </label>
                <select
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value as SourceType)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  disabled={busy}
                >
                  <option value="NOMENCLATURE">Part Nomenclature</option>
                  <option value="LIR">LIR Inspection Document</option>
                  <option value="DRAWING">Drawing</option>
                  <option value="MANUAL">Manual Entry</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-900 dark:text-white">
                  Document Name *
                </label>
                <input
                  type="text"
                  value={documentName}
                  onChange={(e) => setDocumentName(e.target.value)}
                  placeholder="e.g., Part Nomenclature Rev A, LIR SKS-075-271"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  disabled={busy}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-900 dark:text-white">
                  Revision (optional)
                </label>
                <input
                  type="text"
                  value={revision}
                  onChange={(e) => setRevision(e.target.value)}
                  placeholder="e.g., Rev A"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  disabled={busy}
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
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
                  Create Source & Add Items
                </button>
              </div>
            </form>
          )}

          {step === 'characteristic' && (
            <form onSubmit={handleCreateCharacteristic} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-900 dark:text-white">
                    Characteristic Type
                  </label>
                  <select
                    value={charSourceType}
                    onChange={(e) =>
                      setCharSourceType(e.target.value as CharacteristicSourceType)
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    disabled={busy}
                  >
                    <option value="NOMENCLATURE">Nomenclature</option>
                    <option value="LIR">LIR</option>
                    <option value="DRAWING">Drawing</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-900 dark:text-white">
                    Source Document *
                  </label>
                  {eligibleSources.length === 0 ? (
                    <div className="mt-1.5 flex items-center justify-between rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                      <span>No {charSourceType} source</span>
                      <button
                        type="button"
                        onClick={() => {
                          setSourceType(charSourceType);
                          setStep('source');
                        }}
                        className="font-bold underline"
                      >
                        Create
                      </button>
                    </div>
                  ) : (
                    <select
                      value={selectedSourceId}
                      onChange={(e) => setSelectedSourceId(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      disabled={busy}
                      required
                    >
                      {eligibleSources.map((src) => (
                        <option key={src.id} value={src.id}>
                          {src.documentName} ({src.sourceType}
                          {src.revision ? ` · ${src.revision}` : ''})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-900 dark:text-white">
                    Characteristic Number
                  </label>
                  <input
                    type="text"
                    value={charNumber}
                    onChange={(e) => setCharNumber(e.target.value)}
                    placeholder="e.g., 1, 2a, 3.1"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    disabled={busy}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-900 dark:text-white">
                    Unit
                  </label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="e.g., mm, deg"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    disabled={busy}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-900 dark:text-white">
                  Original Description *
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Exact wording from source document"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  disabled={busy}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-900 dark:text-white">
                  Specification
                </label>
                <input
                  type="text"
                  value={specification}
                  onChange={(e) => setSpecification(e.target.value)}
                  placeholder="e.g., 70±0.6, M10×1.5-6g"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  disabled={busy}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-900 dark:text-white">
                    Page Reference
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={pageReference}
                    onChange={(e) => setPageReference(e.target.value)}
                    placeholder="e.g., 1"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    disabled={busy}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-900 dark:text-white">
                    Location Reference
                  </label>
                  <input
                    type="text"
                    value={locationReference}
                    onChange={(e) => setLocationReference(e.target.value)}
                    placeholder="e.g., SECTION A, Detail B"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    disabled={busy}
                  />
                </div>
              </div>

              <div className="flex justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  disabled={busy}
                >
                  Done
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-700 disabled:opacity-50"
                  disabled={busy || eligibleSources.length === 0}
                >
                  {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Add Characteristic
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
