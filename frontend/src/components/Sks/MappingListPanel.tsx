/**
 * Phase 3C: Mapping List Panel
 * Display, filter (ALL/SUGGESTED/UNCONFIRMED/CONFIRMED/REJECTED), delete, and review mappings.
 */

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  MessageSquare,
  Eye,
  Trash2
} from 'lucide-react';
import {
  Characteristic,
  CharacteristicMapping,
  MappingStatus
} from '../../types/characteristicMapping';
import { deleteCharacteristicMapping } from '../../services/characteristicMappingApi';
import { getApiErrorMessage } from '../../utils/characteristicMappingHelpers';
import { MappingReviewDialog } from './MappingReviewDialog';

interface MappingListPanelProps {
  workspaceId: string;
  mappings: CharacteristicMapping[];
  characteristics: Characteristic[];
  currentUserId?: string;
  currentUserRole?: string;
  canReview: boolean;
  onMappingUpdated: () => void;
}

export const MappingListPanel: React.FC<MappingListPanelProps> = ({
  workspaceId,
  mappings,
  characteristics,
  currentUserId,
  currentUserRole,
  canReview,
  onMappingUpdated
}) => {
  const [selectedMapping, setSelectedMapping] = useState<CharacteristicMapping | null>(null);
  const [filterStatus, setFilterStatus] = useState<MappingStatus | 'ALL'>('ALL');
  const [filterType, setFilterType] = useState<string>('ALL');
  const [actionError, setActionError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const resolveChar = (id: string, embedded?: Characteristic): Characteristic | undefined => {
    return characteristics.find((c) => c.id === id) || embedded;
  };

  const canDeleteMapping = (mapping: CharacteristicMapping) => {
    if (!currentUserRole) return false;
    if (currentUserRole === 'ADMIN') return true;
    return mapping.createdById === currentUserId && mapping.status !== 'CONFIRMED';
  };

  const handleDeleteMapping = async (mapping: CharacteristicMapping) => {
    const confirmMsg =
      mapping.status === 'CONFIRMED'
        ? 'This mapping is CONFIRMED. Deleting it will permanently remove it and its review history. Continue?'
        : 'Delete this mapping?';
    if (!window.confirm(confirmMsg)) return;

    setDeletingId(mapping.id);
    setActionError(null);
    try {
      await deleteCharacteristicMapping(workspaceId, mapping.id);
      onMappingUpdated();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Failed to delete mapping.'));
    } finally {
      setDeletingId(null);
    }
  };

  const getStatusIcon = (status: MappingStatus) => {
    switch (status) {
      case 'CONFIRMED':
        return <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />;
      case 'REJECTED':
        return <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />;
      case 'UNCONFIRMED':
        return <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" />;
      case 'SUGGESTED':
        return <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />;
      default:
        return <AlertCircle className="h-4 w-4 text-slate-400" />;
    }
  };

  const getStatusColor = (status: MappingStatus) => {
    switch (status) {
      case 'CONFIRMED':
        return 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200';
      case 'REJECTED':
        return 'border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200';
      case 'UNCONFIRMED':
        return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200';
      case 'SUGGESTED':
        return 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-200';
      default:
        return 'border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-200';
    }
  };

  const uniqueMappingTypes = useMemo(
    () => Array.from(new Set(mappings.map((m) => m.mappingType))),
    [mappings]
  );

  const filteredMappings = useMemo(
    () =>
      mappings.filter((m) => {
        if (filterStatus !== 'ALL' && m.status !== filterStatus) return false;
        if (filterType !== 'ALL' && m.mappingType !== filterType) return false;
        return true;
      }),
    [mappings, filterStatus, filterType]
  );

  const statusCounts = {
    ALL: mappings.length,
    SUGGESTED: mappings.filter((m) => m.status === 'SUGGESTED').length,
    UNCONFIRMED: mappings.filter((m) => m.status === 'UNCONFIRMED').length,
    CONFIRMED: mappings.filter((m) => m.status === 'CONFIRMED').length,
    REJECTED: mappings.filter((m) => m.status === 'REJECTED').length
  };

  const activeDialogFrom = selectedMapping
    ? resolveChar(selectedMapping.fromCharacteristicId, selectedMapping.fromCharacteristic)
    : undefined;
  const activeDialogTo = selectedMapping
    ? resolveChar(selectedMapping.toCharacteristicId, selectedMapping.toCharacteristic)
    : undefined;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      {/* Header */}
      <div className="border-b border-slate-200 p-6 dark:border-slate-800">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Characteristic Mappings
            </h3>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {filteredMappings.length} mapping{filteredMappings.length !== 1 ? 's' : ''} shown
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['ALL', 'SUGGESTED', 'UNCONFIRMED', 'CONFIRMED', 'REJECTED'] as const).map(
              (status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setFilterStatus(status)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    filterStatus === status
                      ? 'bg-cyan-600 text-white'
                      : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {status} ({statusCounts[status]})
                </button>
              )
            )}

            {uniqueMappingTypes.length > 1 && (
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="ALL">All Types</option>
                {uniqueMappingTypes.map((type) => (
                  <option key={type} value={type}>
                    {type.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {actionError && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
            {actionError}
          </div>
        )}
      </div>

      {/* Mappings List */}
      <div className="max-h-[800px] space-y-3 overflow-y-auto p-6">
        {filteredMappings.length === 0 ? (
          <div className="py-12 text-center">
            <AlertCircle className="mx-auto h-12 w-12 text-slate-300 dark:text-slate-700" />
            <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
              No mappings found
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {filterStatus === 'ALL'
                ? 'Select characteristics across columns above to create mappings'
                : `No ${filterStatus.toLowerCase()} mappings`}
            </p>
          </div>
        ) : (
          filteredMappings.map((mapping) => {
            const fromChar = resolveChar(mapping.fromCharacteristicId, mapping.fromCharacteristic);
            const toChar = resolveChar(mapping.toCharacteristicId, mapping.toCharacteristic);

            if (!fromChar || !toChar) return null;

            const latestReview = mapping.reviews?.[0];
            const reviewCount = mapping._count?.reviews || 0;

            return (
              <article
                key={mapping.id}
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                {/* Mapping Header */}
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {getStatusIcon(mapping.status)}
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${getStatusColor(
                        mapping.status
                      )}`}
                    >
                      {mapping.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedMapping(mapping)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Eye className="h-3 w-3" />
                      {canReview ? 'Review / Details' : 'View'}
                    </button>
                    {canDeleteMapping(mapping) && (
                      <button
                        type="button"
                        disabled={deletingId === mapping.id}
                        onClick={() => handleDeleteMapping(mapping)}
                        title="Delete mapping"
                        className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Characteristics */}
                <div className="grid gap-3 lg:grid-cols-[1fr_auto_1fr]">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                    <div className="mb-1 inline-flex rounded bg-cyan-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300">
                      {fromChar.sourceType}
                    </div>
                    {fromChar.characteristicNumber && (
                      <p className="text-[10px] font-bold text-slate-500">
                        #{fromChar.characteristicNumber}
                      </p>
                    )}
                    <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-white">
                      {fromChar.description}
                    </p>
                    {fromChar.specification && (
                      <p className="mt-1 text-[10px] text-slate-600 dark:text-slate-400">
                        {fromChar.specification}
                        {fromChar.unit && ` ${fromChar.unit}`}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-center">
                    <ArrowRight className="h-4 w-4 text-slate-400" />
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                    <div className="mb-1 inline-flex rounded bg-cyan-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300">
                      {toChar.sourceType}
                    </div>
                    {toChar.characteristicNumber && (
                      <p className="text-[10px] font-bold text-slate-500">
                        #{toChar.characteristicNumber}
                      </p>
                    )}
                    <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-white">
                      {toChar.description}
                    </p>
                    {toChar.specification && (
                      <p className="mt-1 text-[10px] text-slate-600 dark:text-slate-400">
                        {toChar.specification}
                        {toChar.unit && ` ${toChar.unit}`}
                      </p>
                    )}
                  </div>
                </div>

                {/* Explanation */}
                {mapping.explanation && (
                  <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                    <div className="flex items-start gap-2">
                      <MessageSquare className="mt-0.5 h-3 w-3 shrink-0 text-slate-500" />
                      <p className="text-xs text-slate-700 dark:text-slate-300">
                        {mapping.explanation}
                      </p>
                    </div>
                  </div>
                )}

                {/* Latest Review */}
                {latestReview && (
                  <div className="mt-3 rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      {latestReview.decision === 'CONFIRM' ? (
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                      ) : latestReview.decision === 'REJECT' ? (
                        <XCircle className="h-3 w-3 text-red-600" />
                      ) : (
                        <AlertCircle className="h-3 w-3 text-amber-600" />
                      )}
                      {latestReview.decision} by {latestReview.reviewer?.name}
                    </div>
                    {latestReview.comment && (
                      <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                        {latestReview.comment}
                      </p>
                    )}
                    {reviewCount > 1 && (
                      <p className="mt-2 text-[10px] text-slate-500">
                        +{reviewCount - 1} earlier review{reviewCount - 1 !== 1 ? 's' : ''}
                      </p>
                    )}
                  </div>
                )}

                {/* Metadata */}
                <div className="mt-3 flex items-center justify-between text-[10px] text-slate-500">
                  <span>
                    Created by {mapping.createdBy?.name || 'Unknown'} ·{' '}
                    {new Date(mapping.createdAt).toLocaleDateString()}
                  </span>
                  <span className="font-mono">{mapping.mappingType.replace(/_/g, ' ')}</span>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Review Dialog */}
      {selectedMapping && activeDialogFrom && activeDialogTo && (
        <MappingReviewDialog
          workspaceId={workspaceId}
          mapping={selectedMapping}
          fromCharacteristic={activeDialogFrom}
          toCharacteristic={activeDialogTo}
          canReview={canReview}
          canDelete={canDeleteMapping(selectedMapping)}
          onClose={() => setSelectedMapping(null)}
          onReviewed={onMappingUpdated}
        />
      )}
    </div>
  );
};
