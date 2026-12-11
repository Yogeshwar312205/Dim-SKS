/**
 * Phase 3C: SKS Characteristic Mapping Panel
 * Main interface for managing characteristic mappings between drawing, nomenclature, and LIR
 */

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSearch,
  FileText,
  GitFork,
  Loader2,
  Plus,
  XCircle
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { SksWorkspaceSession } from '../../types/sksInspection';
import {
  Characteristic,
  CharacteristicSource,
  CharacteristicMapping,
  CharacteristicSourceType
} from '../../types/characteristicMapping';
import {
  deleteCharacteristic,
  listCharacteristicSources,
  listCharacteristics,
  listCharacteristicMappings
} from '../../services/characteristicMappingApi';
import { getApiErrorMessage } from '../../utils/characteristicMappingHelpers';
import { CharacteristicSourceManager } from './CharacteristicSourceManager';
import { CharacteristicListPanel } from './CharacteristicListPanel';
import { CharacteristicEditDialog } from './CharacteristicEditDialog';
import { DrawingCandidateImportModal } from './DrawingCandidateImportModal';
import { MappingCreationPanel } from './MappingCreationPanel';
import { MappingListPanel } from './MappingListPanel';

interface SksCharacteristicMappingPanelProps {
  activeSession: SksWorkspaceSession | null;
  workspaceId: string;
}

export const SksCharacteristicMappingPanel: React.FC<SksCharacteristicMappingPanelProps> = ({
  activeSession,
  workspaceId
}) => {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Data state
  const [sources, setSources] = useState<CharacteristicSource[]>([]);
  const [characteristics, setCharacteristics] = useState<Characteristic[]>([]);
  const [mappings, setMappings] = useState<CharacteristicMapping[]>([]);

  // UI state
  const [selectedCharacteristics, setSelectedCharacteristics] = useState<Set<string>>(new Set());
  const [showSourceManager, setShowSourceManager] = useState(false);
  const [sourceManagerTab, setSourceManagerTab] = useState<'list' | 'source' | 'characteristic'>(
    'source'
  );
  const [sourceManagerType, setSourceManagerType] =
    useState<CharacteristicSourceType>('NOMENCLATURE');
  const [showImportModal, setShowImportModal] = useState(false);
  const [editingCharacteristic, setEditingCharacteristic] = useState<Characteristic | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Permissions (backend enforces authoritatively)
  const canCreateMapping = Boolean(user && ['INSPECTOR', 'ENGINEER', 'ADMIN'].includes(user.role));
  const canReview = Boolean(user && ['ENGINEER', 'ADMIN'].includes(user.role));

  useEffect(() => {
    if (!activeSession || !workspaceId) {
      setLoading(false);
      return;
    }

    let isMounted = true;

    async function loadData() {
      setLoading(true);
      setError(null);

      try {
        const [sourcesRes, charsRes, mappingsRes] = await Promise.all([
          listCharacteristicSources(workspaceId),
          listCharacteristics(workspaceId),
          listCharacteristicMappings(workspaceId)
        ]);
        if (!isMounted) return;

        setSources(sourcesRes.sources);
        setCharacteristics(charsRes.characteristics);
        setMappings(mappingsRes.mappings);
      } catch (err) {
        if (!isMounted) return;
        setError(getApiErrorMessage(err, 'Failed to load characteristic mapping data.'));
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    void loadData();
    return () => {
      isMounted = false;
    };
  }, [activeSession, workspaceId, refreshTrigger]);

  const handleRefresh = () => {
    setActionError(null);
    setRefreshTrigger((prev) => prev + 1);
  };

  const handleCharacteristicToggle = (charId: string) => {
    setSelectedCharacteristics((prev) => {
      const next = new Set(prev);
      if (next.has(charId)) {
        next.delete(charId);
      } else {
        next.add(charId);
      }
      return next;
    });
  };

  const handleQuickAdd = (type: CharacteristicSourceType) => {
    const hasMatchingSource = sources.some(
      (s) => s.sourceType === type || s.sourceType === 'MANUAL'
    );
    setSourceManagerType(type);
    setSourceManagerTab(hasMatchingSource ? 'characteristic' : 'source');
    setShowSourceManager(true);
  };

  const handleDeleteCharacteristic = async (char: Characteristic) => {
    const mappingCount = (char._count?.mappingsFrom || 0) + (char._count?.mappingsTo || 0);
    const confirmed = window.confirm(
      `Delete characteristic "${char.description}"?${
        mappingCount > 0 ? ` It currently participates in ${mappingCount} mapping(s).` : ''
      }`
    );
    if (!confirmed) return;

    setActionError(null);
    try {
      await deleteCharacteristic(workspaceId, char.id);
      setSelectedCharacteristics((prev) => {
        const next = new Set(prev);
        next.delete(char.id);
        return next;
      });
      handleRefresh();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Failed to delete characteristic.'));
    }
  };

  const handleMappingCreated = () => {
    setSelectedCharacteristics(new Set());
    handleRefresh();
  };

  // Group characteristics by type
  const drawingChars = characteristics.filter((c) => c.sourceType === 'DRAWING');
  const nomenclatureChars = characteristics.filter((c) => c.sourceType === 'NOMENCLATURE');
  const lirChars = characteristics.filter((c) => c.sourceType === 'LIR');

  // Stats
  const totalConfirmed = mappings.filter((m) => m.status === 'CONFIRMED').length;
  const totalUnconfirmed = mappings.filter((m) => m.status === 'UNCONFIRMED').length;
  const totalSuggested = mappings.filter((m) => m.status === 'SUGGESTED').length;
  const totalRejected = mappings.filter((m) => m.status === 'REJECTED').length;

  if (!activeSession) {
    return (
      <section className="flex-1 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <AlertTriangle className="mx-auto h-12 w-12 text-amber-500" />
        <h3 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">
          No SKS Workspace Selected
        </h3>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Select or create an SKS workspace to access characteristic mapping.
        </p>
      </section>
    );
  }

  if (loading) {
    return (
      <section className="flex-1 rounded-2xl border border-slate-200 bg-white p-12 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col items-center justify-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-cyan-600" />
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Loading characteristic mapping data...
          </p>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="flex-1 rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm dark:border-red-800 dark:bg-slate-900">
        <XCircle className="mx-auto h-12 w-12 text-red-500" />
        <h3 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">
          Failed to Load Data
        </h3>
        <p className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>
        <button
          type="button"
          onClick={handleRefresh}
          className="mt-4 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-700"
        >
          Retry
        </button>
      </section>
    );
  }

  return (
    <section className="flex-1 space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800 sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300">
                <GitFork className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-700 dark:text-cyan-400">
                  Phase 3C · Nomenclature ↔ LIR
                </p>
                <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                  Characteristic Mapping
                </h2>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-400">
                  Import drawing candidates from Phase 3B, enter nomenclature and LIR
                  characteristics, and establish reviewed 1-to-1, 1-to-many, or many-to-1 mappings.
                </p>
              </div>
            </div>
            <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Active
            </span>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-4 sm:p-7 lg:grid-cols-7">
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950/60">
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Drawing</p>
            <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
              {drawingChars.length}
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950/60">
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
              Nomenclature
            </p>
            <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
              {nomenclatureChars.length}
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950/60">
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">LIR</p>
            <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
              {lirChars.length}
            </p>
          </div>
          <div className="rounded-lg bg-blue-50 p-3 dark:bg-blue-950/40">
            <p className="text-[9px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              Suggested
            </p>
            <p className="mt-1 text-lg font-bold text-blue-900 dark:text-blue-200">
              {totalSuggested}
            </p>
          </div>
          <div className="rounded-lg bg-amber-50 p-3 dark:bg-amber-950/40">
            <p className="text-[9px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Unconfirmed
            </p>
            <p className="mt-1 text-lg font-bold text-amber-900 dark:text-amber-200">
              {totalUnconfirmed}
            </p>
          </div>
          <div className="rounded-lg bg-emerald-50 p-3 dark:bg-emerald-950/40">
            <p className="text-[9px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Confirmed
            </p>
            <p className="mt-1 text-lg font-bold text-emerald-900 dark:text-emerald-200">
              {totalConfirmed}
            </p>
          </div>
          <div className="rounded-lg bg-red-50 p-3 dark:bg-red-950/40">
            <p className="text-[9px] font-bold uppercase tracking-wider text-red-700 dark:text-red-400">
              Rejected
            </p>
            <p className="mt-1 text-lg font-bold text-red-900 dark:text-red-200">
              {totalRejected}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="border-t border-slate-100 p-5 dark:border-slate-800 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-3">
              {canCreateMapping && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowImportModal(true)}
                    className="inline-flex items-center gap-2 rounded-lg border border-cyan-600 bg-cyan-50 px-4 py-2 text-xs font-semibold text-cyan-800 hover:bg-cyan-100 dark:border-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-300"
                  >
                    <FileSearch className="h-4 w-4" />
                    Import Phase 3B Candidates
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSourceManagerTab(sources.length > 0 ? 'list' : 'source');
                      setSourceManagerType('NOMENCLATURE');
                      setShowSourceManager(true);
                    }}
                    className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-700"
                  >
                    <Plus className="h-4 w-4" />
                    Manage Sources & Characteristics
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={handleRefresh}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <FileText className="h-4 w-4" />
                Refresh Data
              </button>
            </div>

            {selectedCharacteristics.size > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                  {selectedCharacteristics.size} selected
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedCharacteristics(new Set())}
                  className="text-xs font-semibold text-slate-500 underline hover:text-slate-700"
                >
                  Clear
                </button>
              </div>
            )}
          </div>

          {actionError && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
              {actionError}
            </div>
          )}
        </div>
      </div>

      {/* Dialogs */}
      {showSourceManager && (
        <CharacteristicSourceManager
          workspaceId={workspaceId}
          sources={sources}
          initialTab={sourceManagerTab}
          initialSourceType={sourceManagerType}
          onClose={() => setShowSourceManager(false)}
          onSourceChanged={handleRefresh}
          onCharacteristicCreated={handleRefresh}
        />
      )}

      {showImportModal && (
        <DrawingCandidateImportModal
          workspaceId={workspaceId}
          activeSession={activeSession}
          sources={sources}
          existingCharacteristics={characteristics}
          onClose={() => setShowImportModal(false)}
          onImported={handleRefresh}
        />
      )}

      {editingCharacteristic && (
        <CharacteristicEditDialog
          workspaceId={workspaceId}
          characteristic={editingCharacteristic}
          onClose={() => setEditingCharacteristic(null)}
          onUpdated={handleRefresh}
        />
      )}

      {/* Three-Column Characteristic Lists */}
      <div className="grid gap-6 lg:grid-cols-3">
        <CharacteristicListPanel
          title="Drawing Characteristics"
          sourceType="DRAWING"
          characteristics={drawingChars}
          selectedIds={selectedCharacteristics}
          mappings={mappings}
          currentUserId={user?.id}
          currentUserRole={user?.role}
          canSelect={canCreateMapping}
          canCreate={canCreateMapping}
          onToggle={handleCharacteristicToggle}
          onQuickAdd={handleQuickAdd}
          onEdit={setEditingCharacteristic}
          onDelete={handleDeleteCharacteristic}
          onImportDrawingCandidates={() => setShowImportModal(true)}
        />
        <CharacteristicListPanel
          title="Part Nomenclature"
          sourceType="NOMENCLATURE"
          characteristics={nomenclatureChars}
          selectedIds={selectedCharacteristics}
          mappings={mappings}
          currentUserId={user?.id}
          currentUserRole={user?.role}
          canSelect={canCreateMapping}
          canCreate={canCreateMapping}
          onToggle={handleCharacteristicToggle}
          onQuickAdd={handleQuickAdd}
          onEdit={setEditingCharacteristic}
          onDelete={handleDeleteCharacteristic}
        />
        <CharacteristicListPanel
          title="LIR Characteristics"
          sourceType="LIR"
          characteristics={lirChars}
          selectedIds={selectedCharacteristics}
          mappings={mappings}
          currentUserId={user?.id}
          currentUserRole={user?.role}
          canSelect={canCreateMapping}
          canCreate={canCreateMapping}
          onToggle={handleCharacteristicToggle}
          onQuickAdd={handleQuickAdd}
          onEdit={setEditingCharacteristic}
          onDelete={handleDeleteCharacteristic}
        />
      </div>

      {/* Mapping Creation Panel (1:1, 1:many, many:1) */}
      {selectedCharacteristics.size >= 2 && canCreateMapping && (
        <MappingCreationPanel
          workspaceId={workspaceId}
          selectedCharacteristicIds={Array.from(selectedCharacteristics)}
          characteristics={characteristics}
          existingMappings={mappings}
          onMappingCreated={handleMappingCreated}
          onCancel={() => setSelectedCharacteristics(new Set())}
        />
      )}

      {/* Existing Mappings List */}
      <MappingListPanel
        workspaceId={workspaceId}
        mappings={mappings}
        characteristics={characteristics}
        currentUserId={user?.id}
        currentUserRole={user?.role}
        canReview={canReview}
        onMappingUpdated={handleRefresh}
      />
    </section>
  );
};
