import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  FileSpreadsheet,
  GitFork,
  ScanSearch,
  ShieldCheck
} from 'lucide-react';
import { SksWorkspaceSection, SksWorkspaceSession } from '../../types/sksInspection';

interface SksWorkflowPanelProps {
  section: SksWorkspaceSection;
  activeSession: SksWorkspaceSession | null;
}

const panels: Record<
  SksWorkspaceSection,
  {
    title: string;
    eyebrow: string;
    description: string;
    nextPhase: string;
    icon: React.ComponentType<{ className?: string }>;
    points: string[];
  }
> = {
  'engineering-analysis': {
    title: 'Engineering Analysis',
    eyebrow: 'Drawing intelligence',
    description:
      'Review detected dimension candidates with their original text, drawing location, evidence, and AI confidence.',
    nextPhase: 'Phase 3B.2',
    icon: ScanSearch,
    points: [
      'A dedicated panel runs and persists SKS-scoped analysis.',
      'AI output remains a suggestion until an authorized person reviews it.',
      'Specifications, tolerances, inspection methods, and results are not auto-approved.'
    ]
  },
  'characteristic-mapping': {
    title: 'Characteristic Mapping',
    eyebrow: 'Nomenclature ↔ LIR',
    description:
      'Review relationships between drawing evidence, the part nomenclature, and LIR inspection characteristics.',
    nextPhase: 'Phase 3C',
    icon: GitFork,
    points: [
      'One-to-many and many-to-one relationships will be supported.',
      'Unconfirmed and unmapped characteristics will remain visible.',
      'No SKS characteristic mappings are prefilled in this Phase 3A shell.'
    ]
  },
  'inspection-plan': {
    title: 'Inspection Plan',
    eyebrow: 'Controlled requirements',
    description:
      'Review source specifications, units, limits, and measurement methods before they can guide an inspection.',
    nextPhase: 'Phase 3D',
    icon: ClipboardList,
    points: [
      'Requirements will retain their source document and page.',
      'AI suggestions will not approve specifications or MMRs.',
      'Unverified or missing values will remain unresolved.'
    ]
  },
  'inspection-entry': {
    title: 'Inspection Entry',
    eyebrow: 'Actual observations',
    description:
      'A later phase will record multiple numerical and qualitative observations for each planned characteristic.',
    nextPhase: 'Phase 3E',
    icon: FileCheck2,
    points: [
      'No actual observations have been recorded in this workspace.',
      'Reference-document sample readings are not copied into inspection sessions.',
      'Results will be evaluated only against reviewed, applicable criteria.'
    ]
  },
  'lir-report': {
    title: 'SKS LIR Report',
    eyebrow: 'Inspection reporting',
    description:
      'Generate an SKS-specific workbook from the approved plan and actual inspection observations.',
    nextPhase: 'Phase 3F',
    icon: FileSpreadsheet,
    points: [
      'The existing generic Excel export remains separate and unchanged.',
      'Report cells for unrecorded observations will remain blank or pending.',
      'No example LIR measurements are included as actual results.'
    ]
  },
  'history': {
    title: 'History',
    eyebrow: 'Activity log',
    description:
      'View all workspace activity including analysis runs, reviews, mappings, and changes.',
    nextPhase: 'Phase 3G',
    icon: FileSpreadsheet,
    points: [
      'Complete audit trail of all workspace activities.',
      'Review history with timestamps and user attribution.',
      'No data is deleted from the history log.'
    ]
  }
};

export const SksWorkflowPanel: React.FC<SksWorkflowPanelProps> = ({
  section,
  activeSession
}) => {
  const panel = panels[section];
  const Icon = panel.icon;

  return (
    <section className="flex-1 rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="border-b border-slate-100 p-5 dark:border-slate-800 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300">
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-700 dark:text-cyan-400">
                {panel.eyebrow}
              </p>
              <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                {panel.title}
              </h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-400">
                {panel.description}
              </p>
            </div>
          </div>
          <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
            <AlertCircle className="h-3.5 w-3.5" />
            Coming in {panel.nextPhase}
          </span>
        </div>
      </div>

      <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[minmax(0,1.3fr)_minmax(240px,0.7fr)]">
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
            Workflow safeguards
          </h3>
          <ul className="space-y-3">
            {panel.points.map((point) => (
              <li key={point} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-700 dark:text-cyan-400" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <aside className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            SKS workflow foundation
          </div>
          <p className="mt-2 text-xs leading-5 text-slate-600 dark:text-slate-400">
            This workflow step is not enabled yet. It does not approve, map, record
            observations, or generate an SKS report.
          </p>
          <div className="mt-4 rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Current session
            </p>
            {activeSession ? (
              <p className="mt-1 truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                {activeSession.partNumber} · {activeSession.batchNumber}
              </p>
            ) : (
              <p className="mt-1 text-xs text-slate-500">No drawing session selected</p>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
};
