import React, { FormEvent, useMemo, useState } from 'react';
import { ArrowRight, FilePlus2, FileText, Plus, X } from 'lucide-react';
import { Drawing } from '../../types/drawing';
import { SksSessionStartRequest, SksWorkspaceSession } from '../../types/sksInspection';

interface SksSessionLauncherProps {
  drawings: Drawing[];
  activeSession: SksWorkspaceSession | null;
  loading: boolean;
  startingSession: boolean;
  onStartSession: (data: SksSessionStartRequest) => Promise<void>;
  onClearSession: () => void;
}

export const SksSessionLauncher: React.FC<SksSessionLauncherProps> = ({
  drawings,
  activeSession,
  loading,
  startingSession,
  onStartSession,
  onClearSession
}) => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [drawingId, setDrawingId] = useState('');
  const [name, setName] = useState('');
  const [partNumber, setPartNumber] = useState('');
  const [partName, setPartName] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [error, setError] = useState<string | null>(null);

  const selectedDrawing = useMemo(
    () => drawings.find((drawing) => drawing.id === drawingId) || null,
    [drawings, drawingId]
  );

  const openDialog = () => {
    setError(null);
    setDrawingId('');
    setName('');
    setPartNumber('');
    setPartName('');
    setBatchNumber('');
    setDialogOpen(true);
  };

  const handleDrawingChange = (nextDrawingId: string) => {
    setDrawingId(nextDrawingId);
    const drawing = drawings.find((item) => item.id === nextDrawingId);
    if (drawing) {
      setName(`SKS Inspection - ${drawing.name}`);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedDrawing) {
      setError('Select a drawing to start an SKS workspace.');
      return;
    }

    setError(null);
    try {
      await onStartSession({
        drawingId: selectedDrawing.id,
        name: name.trim(),
        partNumber: partNumber.trim(),
        partName: partName.trim(),
        revision: selectedDrawing.revision,
        batchNumber: batchNumber.trim()
      });
      setDialogOpen(false);
    } catch (requestError: any) {
      setError(
        requestError?.response?.data?.error ||
          requestError?.message ||
          'Unable to start the SKS workspace.'
      );
    }
  };

  return (
    <>
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300">
              <FileText className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              {activeSession ? (
                <>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-700 dark:text-cyan-400">
                    Active workspace
                  </p>
                  <h2 className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-white">
                    {activeSession.name}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {activeSession.partNumber} · {activeSession.batchNumber} ·{' '}
                    {activeSession.drawing?.name || 'Drawing'}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
                    Drawing and session
                  </p>
                  <h2 className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                    Start or resume an SKS workspace
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Choose an uploaded drawing and enter the part and batch details.
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            {activeSession && (
              <button
                type="button"
                onClick={onClearSession}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Close workspace
              </button>
            )}
            <button
              type="button"
              onClick={openDialog}
              disabled={drawings.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-cyan-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {activeSession ? <Plus className="h-4 w-4" /> : <FilePlus2 className="h-4 w-4" />}
              {activeSession ? 'Start another session' : 'Start SKS session'}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        {loading && drawings.length === 0 ? (
          <p className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            Loading uploaded drawings…
          </p>
        ) : drawings.length === 0 ? (
          <p className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            No drawings are available yet. Upload a PDF from the existing Drawings page first.
          </p>
        ) : null}
      </section>

      {dialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="sks-session-dialog-title"
            className="my-auto w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-700 dark:text-cyan-400">
                  SKS inspection
                </p>
                <h2
                  id="sks-session-dialog-title"
                  className="mt-1 text-lg font-bold text-slate-900 dark:text-white"
                >
                  Start a workspace
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Session details are required; no measurements are created at this stage.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDialogOpen(false)}
                aria-label="Close dialog"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Engineering drawing
                </span>
                <select
                  required
                  value={drawingId}
                  onChange={(event) => handleDrawingChange(event.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-cyan-600 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="">Select an uploaded drawing</option>
                  {drawings.map((drawing) => (
                    <option key={drawing.id} value={drawing.id}>
                      {drawing.name} · {drawing.revision}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Workspace name
                </span>
                <input
                  required
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-cyan-600 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Part number
                  </span>
                  <input
                    required
                    value={partNumber}
                    onChange={(event) => setPartNumber(event.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-cyan-600 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Batch / lot number
                  </span>
                  <input
                    required
                    value={batchNumber}
                    onChange={(event) => setBatchNumber(event.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-cyan-600 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Part name
                </span>
                <input
                  required
                  value={partName}
                  onChange={(event) => setPartName(event.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-cyan-600 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </label>

              {selectedDrawing && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Drawing revision: <span className="font-semibold">{selectedDrawing.revision}</span>
                </p>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setDialogOpen(false)}
                  className="rounded-lg px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={startingSession}
                  className="rounded-lg bg-cyan-700 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-600 disabled:cursor-wait disabled:opacity-60"
                >
                  {startingSession ? 'Starting…' : 'Open SKS workspace'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
