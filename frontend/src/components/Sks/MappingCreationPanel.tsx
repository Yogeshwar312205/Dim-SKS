/**
 * Phase 3C: Mapping Creation Panel
 * Supports 1-to-1, 1-to-many, and many-to-1 mapping creation between selected
 * characteristics across two distinct source types, with direction swap and
 * duplicate checking.
 */

import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  Loader2,
  X
} from 'lucide-react';
import {
  Characteristic,
  CharacteristicMapping,
  CharacteristicMappingInput
} from '../../types/characteristicMapping';
import { createCharacteristicMapping } from '../../services/characteristicMappingApi';
import {
  buildBatchMappingPlan,
  getApiErrorMessage
} from '../../utils/characteristicMappingHelpers';

interface MappingCreationPanelProps {
  workspaceId: string;
  selectedCharacteristicIds: string[];
  characteristics: Characteristic[];
  existingMappings: CharacteristicMapping[];
  onMappingCreated: () => void;
  onCancel: () => void;
}

export const MappingCreationPanel: React.FC<MappingCreationPanelProps> = ({
  workspaceId,
  selectedCharacteristicIds,
  characteristics,
  existingMappings,
  onMappingCreated,
  onCancel
}) => {
  const [explanation, setExplanation] = useState('');
  const [swapDirection, setSwapDirection] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedChars = useMemo(
    () =>
      selectedCharacteristicIds
        .map((id) => characteristics.find((c) => c.id === id))
        .filter((c): c is Characteristic => Boolean(c)),
    [selectedCharacteristicIds, characteristics]
  );

  const plan = useMemo(
    () => buildBatchMappingPlan(selectedChars, existingMappings, swapDirection),
    [selectedChars, existingMappings, swapDirection]
  );

  if (selectedChars.length < 2) {
    return null;
  }

  const handleCreateMappings = async () => {
    if (!plan.valid || plan.newPairsCount === 0) {
      setError(plan.reason || 'All selected pairs are already mapped.');
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const pairsToCreate = plan.pairs.filter((p) => !p.alreadyExists);
      const failures: string[] = [];

      for (const pair of pairsToCreate) {
        const input: CharacteristicMappingInput = {
          fromCharacteristicId: pair.from.id,
          toCharacteristicId: pair.to.id,
          mappingType: pair.mappingType,
          status: 'UNCONFIRMED',
          explanation: explanation.trim() || null
        };
        try {
          await createCharacteristicMapping(workspaceId, input);
        } catch (err) {
          failures.push(
            `${pair.from.description} → ${pair.to.description}: ${getApiErrorMessage(
              err,
              'creation failed'
            )}`
          );
        }
      }

      if (failures.length > 0) {
        setError(failures.join(' | '));
        if (failures.length < pairsToCreate.length) {
          onMappingCreated();
        }
      } else {
        onMappingCreated();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border-2 border-cyan-500 bg-cyan-50/50 p-6 shadow-lg dark:border-cyan-700 dark:bg-cyan-950/20">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Create Mapping{plan.newPairsCount > 1 ? 's' : ''}
            </h3>
            {plan.relationshipLabel && (
              <span className="rounded-full bg-cyan-600 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                {plan.relationshipLabel}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Supports 1-to-1, 1-to-many, and many-to-1 relationships across source types.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          disabled={busy}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </div>
      )}

      {!plan.valid ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {plan.reason}
        </div>
      ) : (
        <>
          {/* Source & Target Groups */}
          <div className="mb-4 grid gap-4 lg:grid-cols-[1fr_auto_1fr]">
            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                From ({plan.fromGroup.length})
              </p>
              {plan.fromGroup.map((ch) => (
                <div
                  key={ch.id}
                  className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
                >
                  <span className="inline-flex rounded bg-cyan-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300">
                    {ch.sourceType}
                  </span>
                  <p className="mt-1 text-xs font-bold text-slate-900 dark:text-white">
                    {ch.characteristicNumber ? `#${ch.characteristicNumber} · ` : ''}
                    {ch.description}
                  </p>
                  {ch.specification && (
                    <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                      {ch.specification} {ch.unit || ''}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-col items-center justify-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-600">
                <ArrowRight className="h-5 w-5 text-white" />
              </div>
              <button
                type="button"
                onClick={() => setSwapDirection((prev) => !prev)}
                disabled={busy}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ArrowLeftRight className="h-3 w-3" /> Swap
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                To ({plan.toGroup.length})
              </p>
              {plan.toGroup.map((ch) => (
                <div
                  key={ch.id}
                  className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
                >
                  <span className="inline-flex rounded bg-cyan-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300">
                    {ch.sourceType}
                  </span>
                  <p className="mt-1 text-xs font-bold text-slate-900 dark:text-white">
                    {ch.characteristicNumber ? `#${ch.characteristicNumber} · ` : ''}
                    {ch.description}
                  </p>
                  {ch.specification && (
                    <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                      {ch.specification} {ch.unit || ''}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Planned Pairs Summary */}
          <div className="mb-4 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Mappings to Create ({plan.newPairsCount} new of {plan.pairs.length} selected)
            </p>
            <ul className="mt-2 space-y-1 text-xs">
              {plan.pairs.map((p) => (
                <li
                  key={`${p.from.id}-${p.to.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 text-slate-700 dark:text-slate-300"
                >
                  <span>
                    {p.from.characteristicNumber ? `#${p.from.characteristicNumber} ` : ''}
                    {p.from.description} →{' '}
                    {p.to.characteristicNumber ? `#${p.to.characteristicNumber} ` : ''}
                    {p.to.description}
                  </span>
                  {p.alreadyExists ? (
                    <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      Already Mapped (Skipped)
                    </span>
                  ) : (
                    <span className="rounded bg-cyan-100 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300">
                      {p.mappingType}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Explanation */}
          <div className="mb-4">
            <label className="block text-xs font-semibold text-slate-900 dark:text-white">
              Mapping Explanation (optional)
            </label>
            <textarea
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="Explain why these characteristics map together..."
              rows={2}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              disabled={busy}
            />
          </div>

          {/* Actions */}
          <div className="flex justify-between gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              disabled={busy}
            >
              Clear Selection
            </button>
            <button
              type="button"
              onClick={handleCreateMappings}
              disabled={busy || plan.newPairsCount === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-700 disabled:opacity-50"
            >
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Create {plan.newPairsCount} Mapping{plan.newPairsCount !== 1 ? 's' : ''}
                </>
              )}
            </button>
          </div>

          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/40">
            <p className="text-xs text-amber-800 dark:text-amber-200">
              <strong>Note:</strong> Mappings are created as <strong>UNCONFIRMED</strong>. An
              ENGINEER or ADMIN must review and confirm them.
            </p>
          </div>
        </>
      )}
    </div>
  );
};
