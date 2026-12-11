import React, { useEffect, useState } from 'react';
import { ClipboardCheck, Plus, Eye } from 'lucide-react';
import api from '../services/api';
import { useAuthStore } from '../store/useAuthStore';
import type { InspectionExecutionRun, InspectionObservation } from '../types/inspectionPlan';
import { InspectionExecutionDialog } from '../components/Sks/InspectionExecutionDialog';

interface InspectionExecutionProps {
  workspaceId: string;
}

export const InspectionExecution: React.FC<InspectionExecutionProps> = ({ workspaceId }) => {
  const { user } = useAuthStore();
  const [runs, setRuns] = useState<InspectionExecutionRun[]>([]);
  const [selectedRun, setSelectedRun] = useState<InspectionExecutionRun | null>(null);
  const [runDetails, setRunDetails] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [selectedRunId, setSelectedRunId] = useState<string | undefined>();

  const canCreateRun = user && ['ADMIN', 'ENGINEER', 'INSPECTOR'].includes(user.role);

  useEffect(() => {
    if (!workspaceId) return;
    fetchRuns();
  }, [workspaceId]);

  const fetchRuns = async () => {
    try {
      const res = await api.get(`/sks/workspaces/${workspaceId}/inspection-execution`);
      setRuns(res.data.runs);
    } catch (error) {
      console.error('Failed to load runs:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRunDetails = async (runId: string) => {
    try {
      const res = await api.get(`/sks/workspaces/${workspaceId}/inspection-execution/${runId}`);
      setRunDetails(res.data.run);
    } catch (error) {
      console.error('Failed to load run details:', error);
    }
  };

  const handleRunClick = async (run: InspectionExecutionRun) => {
    setSelectedRun(run);
    await fetchRunDetails(run.id);
  };

  const handleStartNewRun = () => {
    setSelectedRunId(undefined);
    setShowDialog(true);
  };

  const handleViewRun = (runId: string) => {
    setSelectedRunId(runId);
    setShowDialog(true);
  };

  return (
    <div className="bg-slate-50 dark:bg-slate-950 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Inspection Execution</h1>
          {canCreateRun && (
            <button
              onClick={handleStartNewRun}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              <Plus className="w-4 h-4" />
              Start New Run
            </button>
          )}
        </div>

        {loading ? (
          <div>Loading...</div>
        ) : runs.length === 0 ? (
          <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
            <ClipboardCheck className="w-12 h-12 mx-auto text-slate-400 mb-4" />
            <p className="text-slate-600 dark:text-slate-400">No inspection runs yet</p>
            {canCreateRun && (
              <button
                onClick={handleStartNewRun}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                <Plus className="w-4 h-4" />
                Start First Run
              </button>
            )}
          </div>
        ) : (
          <div className="grid lg:grid-cols-2 gap-4">
            {/* Runs List */}
            <div className="space-y-4">
              {runs.map(run => (
                <div
                  key={run.id}
                  onClick={() => handleRunClick(run)}
                  className={`bg-white dark:bg-slate-900 rounded-lg border p-4 cursor-pointer transition-colors ${
                    selectedRun?.id === run.id
                      ? 'border-blue-500 dark:border-blue-600'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-semibold text-slate-900 dark:text-white">{run.runNumber}</h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        Plan: {run.plan?.planNumber} Rev {run.plan?.revision}
                      </p>
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        {run._count?.observations || 0} observations
                      </p>
                      {run.inspector?.name && (
                        <p className="text-xs text-slate-500 mt-1">Inspector: {run.inspector.name}</p>
                      )}
                    </div>
                    <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                      run.status === 'COMPLETED' ? 'bg-green-100 text-green-800' :
                      run.status === 'SUBMITTED' ? 'bg-blue-100 text-blue-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                      {run.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Run Details */}
            <div className="sticky top-6">
              {selectedRun && runDetails ? (
                <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">{runDetails.runNumber}</h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Plan: {runDetails.plan?.planNumber} Rev {runDetails.plan?.revision}
                    </p>
                    {runDetails.inspector?.name && (
                      <p className="text-sm text-slate-600 dark:text-slate-400">Inspector: {runDetails.inspector.name}</p>
                    )}
                  </div>

                  {/* Observations Summary */}
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white mb-3">
                      Observations ({runDetails.observations?.length || 0})
                    </h3>
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {runDetails.observations?.map((obs: InspectionObservation) => (
                        <div key={obs.id} className="border border-slate-200 dark:border-slate-800 rounded p-2 text-sm">
                          <div className="flex items-start justify-between">
                            <div>
                              <div className="font-medium text-slate-900 dark:text-white">
                                Item #{obs.planItem?.sequence} Sample {obs.sampleIndex}
                              </div>
                              <div className="text-slate-600 dark:text-slate-400">
                                Value: {obs.actualValue || 'N/A'}
                              </div>
                              {obs.remarks && (
                                <div className="text-xs text-slate-500 mt-1">{obs.remarks}</div>
                              )}
                            </div>
                            <span className={`px-2 py-0.5 text-xs font-semibold rounded ${
                              obs.evaluationStatus === 'PASS' ? 'bg-green-100 text-green-800' :
                              obs.evaluationStatus === 'FAIL' ? 'bg-red-100 text-red-800' :
                              obs.evaluationStatus === 'PENDING' ? 'bg-gray-100 text-gray-800' :
                              'bg-amber-100 text-amber-800'
                            }`}>
                              {obs.evaluationStatus}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* View/Continue Run */}
                  {runDetails.status === 'IN_PROGRESS' && (
                    <button
                      onClick={() => handleViewRun(runDetails.id)}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                    >
                      <Eye className="w-4 h-4" />
                      Continue Recording
                    </button>
                  )}
                </div>
              ) : (
                <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-6 text-center">
                  <ClipboardCheck className="w-12 h-12 mx-auto text-slate-400 mb-4" />
                  <p className="text-slate-600 dark:text-slate-400">Select a run to view details</p>
                </div>
              )}
            </div>
          </div>
        )}

        {showDialog && (
          <InspectionExecutionDialog
            workspaceId={workspaceId}
            runId={selectedRunId}
            onClose={() => {
              setShowDialog(false);
              setSelectedRunId(undefined);
            }}
            onSuccess={() => {
              setShowDialog(false);
              setSelectedRunId(undefined);
              fetchRuns();
            }}
          />
        )}
      </div>
    </div>
  );
};
