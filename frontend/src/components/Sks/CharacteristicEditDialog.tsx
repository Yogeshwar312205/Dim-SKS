/**
 * Phase 3C: Characteristic Edit Dialog
 * Allows authorized users (ENGINEER/ADMIN or creator) to edit characteristic fields
 * while preserving linked drawing candidate evidence as read-only.
 */

import React, { useState } from 'react';
import { Loader2, Save, X } from 'lucide-react';
import {
  Characteristic,
  CharacteristicUpdateInput
} from '../../types/characteristicMapping';
import { updateCharacteristic } from '../../services/characteristicMappingApi';
import { getApiErrorMessage } from '../../utils/characteristicMappingHelpers';

interface CharacteristicEditDialogProps {
  workspaceId: string;
  characteristic: Characteristic;
  onClose: () => void;
  onUpdated: () => void;
}

export const CharacteristicEditDialog: React.FC<CharacteristicEditDialogProps> = ({
  workspaceId,
  characteristic,
  onClose,
  onUpdated
}) => {
  const [characteristicNumber, setCharacteristicNumber] = useState(
    characteristic.characteristicNumber || ''
  );
  const [description, setDescription] = useState(characteristic.description);
  const [specification, setSpecification] = useState(characteristic.specification || '');
  const [unit, setUnit] = useState(characteristic.unit || '');
  const [pageReference, setPageReference] = useState(
    characteristic.pageReference !== null ? String(characteristic.pageReference) : ''
  );
  const [locationReference, setLocationReference] = useState(
    characteristic.locationReference || ''
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      setError('Description is required.');
      return;
    }

    const parsedPage = pageReference.trim() ? Number(pageReference) : null;
    if (parsedPage !== null && (!Number.isInteger(parsedPage) || parsedPage < 1)) {
      setError('Page reference must be a positive integer.');
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const payload: CharacteristicUpdateInput = {
        characteristicNumber: characteristicNumber.trim() || null,
        description: description.trim(),
        specification: specification.trim() || null,
        unit: unit.trim() || null,
        pageReference: parsedPage,
        locationReference: locationReference.trim() || null
      };

      await updateCharacteristic(workspaceId, characteristic.id, payload);
      onUpdated();
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update characteristic.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 p-5 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Edit {characteristic.sourceType} Characteristic
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Source: {characteristic.source?.documentName || 'Unknown'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
              {error}
            </div>
          )}

          {characteristic.drawingCandidate && (
            <div className="rounded-lg border border-cyan-200 bg-cyan-50/70 p-3 text-xs dark:border-cyan-900 dark:bg-cyan-950/30">
              <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-800 dark:text-cyan-300">
                Preserved Original Drawing Text
              </p>
              <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                {characteristic.drawingCandidate.originalDimensionText}
              </p>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Characteristic Number
              </label>
              <input
                type="text"
                value={characteristicNumber}
                onChange={(e) => setCharacteristicNumber(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                disabled={busy}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Unit
              </label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                disabled={busy}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Description *
            </label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              disabled={busy}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Specification
            </label>
            <input
              type="text"
              value={specification}
              onChange={(e) => setSpecification(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              disabled={busy}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Page Reference
              </label>
              <input
                type="number"
                min={1}
                value={pageReference}
                onChange={(e) => setPageReference(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                disabled={busy}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Location Reference
              </label>
              <input
                type="text"
                value={locationReference}
                onChange={(e) => setLocationReference(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                disabled={busy}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-700 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
