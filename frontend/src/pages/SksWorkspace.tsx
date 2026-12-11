import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, ClipboardCheck } from 'lucide-react';
import api from '../services/api';
import { Drawing } from '../types/drawing';
import {
  SksSessionStartRequest,
  SksWorkspaceSession
} from '../types/sksInspection';
import { useSksInspectionStore } from '../store/useSksInspectionStore';
import { SksSessionLauncher } from '../components/Sks/SksSessionLauncher';
import { SksEngineeringAnalysisPanel } from '../components/Sks/SksEngineeringAnalysisPanel';
import { SksCharacteristicMappingPanel } from '../components/Sks/SksCharacteristicMappingPanel';
import { SksWorkspaceNavigation } from '../components/Sks/SksWorkspaceNavigation';
import SksHistoryPanel from '../components/SksHistoryPanel';
import { InspectionPlans } from './InspectionPlans';
import { InspectionExecution } from './InspectionExecution';
import { SksLirReports } from './SksLirReports';

export const SksWorkspace: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    activeSection,
    activeSessionId,
    setActiveSection,
    setActiveSessionId
  } = useSksInspectionStore();
  const routeSessionId = searchParams.get('sessionId');
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [activeSession, setActiveSession] = useState<SksWorkspaceSession | null>(null);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(true);
  const [startingSession, setStartingSession] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const loadWorkspace = async () => {
      setLoadingWorkspace(true);
      setPageError(null);
      try {
        const drawingsResponse = await api.get('/drawings');
        if (!isMounted) return;
        setDrawings(drawingsResponse.data.drawings || []);

        const sessionId = routeSessionId || activeSessionId;
        if (!sessionId) {
          setActiveSession(null);
          setActiveSessionId(null);
          setWorkspaceId(null);
          return;
        }

        const workspaceResponse = await api.get(
          `/sks/workspaces/session/${encodeURIComponent(sessionId)}`
        );
        if (!isMounted) return;
        const workspace = workspaceResponse.data.workspace;
        setActiveSession(workspace.session);
        setActiveSessionId(workspace.inspectionSessionId);
        setWorkspaceId(workspace.id);
      } catch (error: any) {
        if (!isMounted) return;
        setPageError(
          error?.response?.data?.error ||
            error?.message ||
            'Unable to load SKS workspace data.'
        );
        setActiveSession(null);
        setActiveSessionId(null);
        setWorkspaceId(null);
      } finally {
        if (isMounted) setLoadingWorkspace(false);
      }
    };

    loadWorkspace();
    return () => {
      isMounted = false;
    };
  }, [activeSessionId, routeSessionId, setActiveSessionId]);

  const handleStartSession = async (data: SksSessionStartRequest) => {
    setStartingSession(true);
    try {
      const response = await api.post('/sks/workspaces', data);
      const workspace = response.data.workspace;
      const session = workspace.session as SksWorkspaceSession;
      setActiveSession(session);
      setActiveSessionId(workspace.inspectionSessionId);
      setWorkspaceId(workspace.id);
      setSearchParams({ sessionId: workspace.inspectionSessionId });
      setPageError(null);
      setActiveSection('engineering-analysis');
    } catch (error) {
      throw error;
    } finally {
      setStartingSession(false);
    }
  };

  const handleClearSession = () => {
    setActiveSession(null);
    setActiveSessionId(null);
    setWorkspaceId(null);
    setSearchParams({});
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-4 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100 sm:p-6">
      <div className="mx-auto flex min-h-full max-w-[1600px] flex-col gap-5">
        <header className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-cyan-700 text-white shadow-lg shadow-cyan-900/15">
                <ClipboardCheck className="h-6 w-6" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-2xl">
                    SKS Inspection Workspace
                  </h1>
                  <span className="rounded-full border border-cyan-200 bg-cyan-50 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-cyan-800 dark:border-cyan-900 dark:bg-cyan-950/50 dark:text-cyan-300">
                    Phase 3C
                  </span>
                </div>
                <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-400">
                  A dedicated workspace for drawing intelligence, characteristic review,
                  inspection planning, actual observations, and SKS LIR reporting.
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-[9px] font-bold uppercase tracking-[0.17em] text-slate-500">
                Workspace mode
              </p>
              <p className="mt-1 text-xs font-bold text-slate-800 dark:text-slate-200">
                Separate from Dimension Ballooning
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 border-t border-amber-200 bg-amber-50 px-5 py-3 text-xs leading-5 text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/25 dark:text-amber-200 sm:px-7">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Engineering-analysis results are suggestions until reviewed by an authorized
              person. No AI result approves a specification, tolerance, measurement method,
              inspection result, or characteristic mapping.
            </p>
          </div>
        </header>

        {pageError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
          >
            {pageError}
          </div>
        )}

        <SksSessionLauncher
          drawings={drawings}
          activeSession={activeSession}
          loading={loadingWorkspace}
          startingSession={startingSession}
          onStartSession={handleStartSession}
          onClearSession={handleClearSession}
        />

        <SksWorkspaceNavigation
          activeSection={activeSection}
          onChange={setActiveSection}
        />

        {activeSection === 'engineering-analysis' ? (
          <SksEngineeringAnalysisPanel session={activeSession} />
        ) : activeSection === 'characteristic-mapping' ? (
          activeSession && workspaceId ? (
            <SksCharacteristicMappingPanel
              activeSession={activeSession}
              workspaceId={workspaceId}
            />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Please select or create an inspection session to access characteristic mapping.
              </p>
            </div>
          )
        ) : activeSection === 'inspection-plan' ? (
          activeSession && workspaceId ? (
            <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
              <InspectionPlans workspaceId={workspaceId} />
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Please select or create an inspection session to access inspection plans.
              </p>
            </div>
          )
        ) : activeSection === 'inspection-entry' ? (
          activeSession && workspaceId ? (
            <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
              <InspectionExecution workspaceId={workspaceId} />
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Please select or create an inspection session to access inspection execution.
              </p>
            </div>
          )
        ) : activeSection === 'lir-report' ? (
          activeSession && workspaceId ? (
            <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
              <SksLirReports workspaceId={workspaceId} />
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Please select or create an inspection session to access LIR reports.
              </p>
            </div>
          )
        ) : activeSection === 'history' ? (
          activeSession ? (
            <SksHistoryPanel sessionId={activeSession.id} />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Please select or create an inspection session to view history.
              </p>
            </div>
          )
        ) : null}
      </div>
    </div>
  );
};
