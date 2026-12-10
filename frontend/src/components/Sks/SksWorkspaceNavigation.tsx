import React from 'react';
import {
  ClipboardList,
  FileCheck2,
  FileSpreadsheet,
  GitFork,
  ScanSearch,
  History
} from 'lucide-react';
import { SksWorkspaceSection } from '../../types/sksInspection';

const sections: Array<{
  id: SksWorkspaceSection;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'engineering-analysis',
    label: 'Engineering Analysis',
    description: 'Review drawing evidence',
    icon: ScanSearch
  },
  {
    id: 'characteristic-mapping',
    label: 'Characteristic Mapping',
    description: 'Relate nomenclature and LIR',
    icon: GitFork
  },
  {
    id: 'inspection-plan',
    label: 'Inspection Plan',
    description: 'Review requirements and methods',
    icon: ClipboardList
  },
  {
    id: 'inspection-entry',
    label: 'Inspection Entry',
    description: 'Record actual observations',
    icon: FileCheck2
  },
  {
    id: 'lir-report',
    label: 'SKS LIR Report',
    description: 'Prepare the inspection report',
    icon: FileSpreadsheet
  },
  {
    id: 'history',
    label: 'History',
    description: 'View all phases and activity',
    icon: History
  }
];

interface SksWorkspaceNavigationProps {
  activeSection: SksWorkspaceSection;
  onChange: (section: SksWorkspaceSection) => void;
}

export const SksWorkspaceNavigation: React.FC<SksWorkspaceNavigationProps> = ({
  activeSection,
  onChange
}) => (
  <nav
    aria-label="SKS inspection workflow"
    className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
  >
    {sections.map((section, index) => {
      const Icon = section.icon;
      const active = activeSection === section.id;

      return (
        <button
          key={section.id}
          type="button"
          aria-current={active ? 'step' : undefined}
          onClick={() => onChange(section.id)}
          className={`flex min-h-[76px] items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
            active
              ? 'border-cyan-500 bg-cyan-50 text-cyan-950 shadow-sm dark:bg-cyan-950/30 dark:text-cyan-100'
              : 'border-slate-200 bg-white text-slate-700 hover:border-cyan-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-cyan-800 dark:hover:bg-slate-800'
          }`}
        >
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
              active
                ? 'bg-cyan-600 text-white'
                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
            }`}
          >
            <Icon className="h-4 w-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-[10px] font-bold uppercase tracking-widest opacity-60">
              Step {index + 1}
            </span>
            <span className="block truncate text-xs font-bold">{section.label}</span>
            <span className="hidden truncate text-[10px] opacity-70 2xl:block">
              {section.description}
            </span>
          </span>
        </button>
      );
    })}
  </nav>
);
