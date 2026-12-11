/**
 * Phase 3C: Characteristic List Panel
 * Displays characteristics in a column with mapped/unmapped filters, search,
 * linked Phase 3B drawing candidate evidence, and edit/delete actions.
 */

import React, { useMemo, useState } from 'react';
import {
  Check,
  Circle,
  XCircle,
  AlertCircle,
  CheckCircle2,
  FileQuestion,
  Clock,
  Pencil,
  Trash2,
  Plus,
  Search
} from 'lucide-react';
import {
  Characteristic,
  CharacteristicMapping,
  CharacteristicSourceType
} from '../../types/characteristicMapping';
import {
  CharacteristicMappingFilter,
  DerivedCharacteristicStatus,
  filterCharacteristics,
  getCharacteristicMappingStatus,
  parseCandidateReviewCorrection
} from '../../utils/characteristicMappingHelpers';

interface CharacteristicListPanelProps {
  title: string;
  sourceType: CharacteristicSourceType;
  characteristics: Characteristic[];
  selectedIds: Set<string>;
  mappings: CharacteristicMapping[];
  currentUserId?: string;
  currentUserRole?: string;
  canSelect: boolean;
  canCreate: boolean;
  onToggle: (charId: string) => void;
  onQuickAdd: (sourceType: CharacteristicSourceType) => void;
  onEdit: (char: Characteristic) => void;
  onDelete: (char: Characteristic) => void;
  onImportDrawingCandidates?: () => void;
}

export const CharacteristicListPanel: React.FC<CharacteristicListPanelProps> = ({
  title,
  sourceType,
  characteristics,
  selectedIds,
  mappings,
  currentUserId,
  currentUserRole,
  canSelect,
  canCreate,
  onToggle,
  onQuickAdd,
  onEdit,
  onDelete,
  onImportDrawingCandidates
}) => {
  const [mappingFilter, setMappingFilter] = useState<CharacteristicMappingFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredCharacteristics = useMemo(
    () => filterCharacteristics(characteristics, mappings, mappingFilter, searchQuery),
    [characteristics, mappings, mappingFilter, searchQuery]
  );

  const canEditChar = (char: Characteristic) => {
    if (!currentUserRole) return false;
    if (['ADMIN', 'ENGINEER'].includes(currentUserRole)) return true;
    return char.createdById === currentUserId;
  };

  const canDeleteChar = (char: Characteristic) => {
    if (!currentUserRole) return false;
    if (currentUserRole === 'ADMIN') return true;
    return char.createdById === currentUserId;
  };

  const getStatusIcon = (status: DerivedCharacteristicStatus) => {
    switch (status) {
      case 'confirmed':
        return <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />;
      case 'unconfirmed':
        return <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />;
      case 'suggested':
        return <Clock className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />;
      case 'rejected':
        return <XCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />;
      default:
        return <Circle className="h-4 w-4 shrink-0 text-slate-400" />;
    }
  };

  const getStatusColor = (status: DerivedCharacteristicStatus) => {
    switch (status) {
      case 'confirmed':
        return 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30';
      case 'unconfirmed':
        return 'border-amber-200 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30';
      case 'suggested':
        return 'border-blue-200 bg-blue-50/70 dark:border-blue-800 dark:bg-blue-950/30';
      case 'rejected':
        return 'border-red-200 bg-red-50/70 dark:border-red-800 dark:bg-red-950/30';
      default:
        return 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900';
    }
  };

  const mappedCount = characteristics.filter(
    (c) => getCharacteristicMappingStatus(c.id, mappings) !== 'unmapped'
  ).length;
  const unmappedCount = characteristics.length - mappedCount;

  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      {/* Header */}
      <div className="space-y-3 border-b border-slate-200 p-4 dark:border-slate-800">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {characteristics.length} characteristic{characteristics.length !== 1 ? 's' : ''}
            </p>
          </div>
          {canCreate && (
            <div className="flex items-center gap-1.5">
              {sourceType === 'DRAWING' && onImportDrawingCandidates && (
                <button
                  type="button"
                  onClick={onImportDrawingCandidates}
                  className="rounded-lg border border-cyan-300 bg-cyan-50 px-2 py-1 text-[11px] font-semibold text-cyan-800 hover:bg-cyan-100 dark:border-cyan-800 dark:bg-cyan-950/40 dark:text-cyan-300"
                >
                  Import Phase 3B
                </button>
              )}
              <button
                type="button"
                onClick={() => onQuickAdd(sourceType)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Plus className="h-3 w-3" /> Add
              </button>
            </div>
          )}
        </div>

        {/* Mapped/Unmapped Filters & Search */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'ALL', label: `All (${characteristics.length})` },
              { id: 'MAPPED', label: `Mapped (${mappedCount})` },
              { id: 'UNMAPPED', label: `Unmapped (${unmappedCount})` }
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setMappingFilter(f.id)}
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition-colors ${
                mappingFilter === f.id
                  ? 'bg-cyan-600 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${sourceType.toLowerCase()}...`}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs text-slate-900 focus:border-cyan-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>
      </div>

      {/* Characteristic List */}
      <div className="max-h-[560px] flex-1 space-y-2 overflow-y-auto p-4">
        {filteredCharacteristics.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <FileQuestion className="h-10 w-10 text-slate-300 dark:text-slate-700" />
            <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
              {characteristics.length === 0 ? 'No characteristics yet' : 'No matching characteristics'}
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {characteristics.length === 0
                ? sourceType === 'DRAWING'
                  ? 'Import analyzed candidates from Phase 3B or add manually'
                  : `Add ${sourceType.toLowerCase()} characteristics to begin mapping`
                : 'Try adjusting your filter or search query'}
            </p>
          </div>
        ) : (
          filteredCharacteristics.map((char) => {
            const status = getCharacteristicMappingStatus(char.id, mappings);
            const relatedMappings = mappings.filter(
              (m) => m.fromCharacteristicId === char.id || m.toCharacteristicId === char.id
            );
            const confirmedCount = relatedMappings.filter((m) => m.status === 'CONFIRMED').length;
            const isSelected = selectedIds.has(char.id);
            const candidate = char.drawingCandidate;
            const latestCandidateReview = candidate?.reviews?.[0];
            const corrected =
              latestCandidateReview?.decision === 'CORRECT'
                ? parseCandidateReviewCorrection(latestCandidateReview.correction)
                : null;

            return (
              <div
                key={char.id}
                role={canSelect ? 'button' : undefined}
                tabIndex={canSelect ? 0 : undefined}
                onClick={() => canSelect && onToggle(char.id)}
                onKeyDown={(e) => {
                  if (canSelect && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onToggle(char.id);
                  }
                }}
                className={`w-full rounded-lg border p-3 text-left transition-all ${
                  isSelected
                    ? 'border-cyan-500 bg-cyan-50 ring-2 ring-cyan-500 dark:bg-cyan-950/40'
                    : getStatusColor(status)
                } ${canSelect ? 'cursor-pointer hover:shadow-md' : 'cursor-default'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-start gap-2">
                    {getStatusIcon(status)}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        {char.characteristicNumber && (
                          <span className="mr-1 font-bold text-cyan-800 dark:text-cyan-300">
                            #{char.characteristicNumber}
                          </span>
                        )}
                        {char.description}
                      </p>

                      {char.specification && (
                        <p className="mt-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                          {char.specification}
                          {char.unit && ` ${char.unit}`}
                        </p>
                      )}

                      <p className="mt-1 text-[10px] text-slate-500">
                        {char.source?.documentName || 'Source'}
                        {char.pageReference ? ` · Page ${char.pageReference}` : ''}
                        {char.locationReference ? ` · ${char.locationReference}` : ''}
                      </p>

                      {candidate && (
                        <div className="mt-2 rounded border border-slate-200 bg-white/80 p-2 text-[10px] dark:border-slate-700 dark:bg-slate-950/60">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="font-bold text-slate-700 dark:text-slate-200">
                              Text: {candidate.originalDimensionText}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-bold uppercase text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {latestCandidateReview?.decision || 'UNVERIFIED'}
                            </span>
                          </div>
                          {(corrected?.normalizedParameterName || candidate.normalizedParameterName) && (
                            <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                              Param:{' '}
                              {(
                                corrected?.normalizedParameterName ||
                                candidate.normalizedParameterName ||
                                ''
                              ).replace(/_/g, ' ')}
                              {candidate.confidence !== undefined
                                ? ` · ${(candidate.confidence * 100).toFixed(0)}% conf`
                                : ''}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {isSelected && (
                      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-600">
                        <Check className="h-3 w-3 text-white" />
                      </div>
                    )}
                    {canEditChar(char) && (
                      <button
                        type="button"
                        title="Edit characteristic"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEdit(char);
                        }}
                        className="rounded p-1 text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                    )}
                    {canDeleteChar(char) && (
                      <button
                        type="button"
                        title="Delete characteristic"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDelete(char);
                        }}
                        className="rounded p-1 text-slate-500 hover:bg-red-100 hover:text-red-700 dark:hover:bg-red-950/60 dark:hover:text-red-300"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>

                {relatedMappings.length > 0 && (
                  <div className="mt-2 flex items-center justify-between text-[10px] font-semibold">
                    <span className="text-slate-600 dark:text-slate-400">
                      {relatedMappings.length} mapping{relatedMappings.length !== 1 ? 's' : ''}
                    </span>
                    {confirmedCount > 0 && (
                      <span className="text-emerald-700 dark:text-emerald-400">
                        {confirmedCount} confirmed
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Footer Stats */}
      {characteristics.length > 0 && (
        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {
                  characteristics.filter(
                    (c) => getCharacteristicMappingStatus(c.id, mappings) === 'confirmed'
                  ).length
                }
              </p>
              <p className="text-[9px] text-slate-600 dark:text-slate-400">Confirmed</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                {
                  characteristics.filter(
                    (c) => getCharacteristicMappingStatus(c.id, mappings) === 'unconfirmed'
                  ).length
                }
              </p>
              <p className="text-[9px] text-slate-600 dark:text-slate-400">Pending</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-400">
                {unmappedCount}
              </p>
              <p className="text-[9px] text-slate-600 dark:text-slate-400">Unmapped</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
