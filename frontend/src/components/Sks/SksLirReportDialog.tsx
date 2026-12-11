import React, { useState, useEffect } from 'react';
import { X, Save, AlertCircle, FileText } from 'lucide-react';
import api from '../../services/api';
import type { InspectionPlan, InspectionExecutionRun } from '../../types/inspectionPlan';

interface SksLirReportDialogProps {
  workspaceId: string;
  onClose: () => void;
  onSuccess: () => void;
}

export const SksLirReportDialog: React.FC<SksLirReportDialogProps> = ({
  workspaceId,
  onClose,
  onSuccess
}) => {
  const [approvedPlans, setApprovedPlans] = useState<InspectionPlan[]>([]);
  const [submittedRuns, setSubmittedRuns] = useState<InspectionExecutionRun[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [selectedRunId, setSelectedRunId] = useState('');
  const [reportNumber, setReportNumber] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [validationData, setValidationData] = useState<any>(null);

  useEffect(() => {
    loadPlansAndRuns();
  }, []);

  useEffect(() => {
    if (selectedPlanId) {
      filterRunsByPlan();
    }
  }, [selectedPlanId]);

  const loadPlansAndRuns = async () => {
    try {
      const [plansRes, runsRes] = await Promise.all([
        api.get(`/sks/workspaces/${workspaceId}/inspection-plans?status=APPROVED`),
        api.get(`/sks/workspaces/${workspaceId}/inspection-execution?status=SUBMITTED`)
      ]);
      
      setApprovedPlans(plansRes.data.plans || []);
      setSubmittedRuns(runsRes.data.runs || []);
      
      // Auto-generate report number
      const reportsRes = await api.get(`/sks/workspaces/${workspaceId}/lir-reports`);
      const nextNum = (reportsRes.data.reports?.length || 0) + 1;
      setReportNumber(`LIR-${String(nextNum).padStart(3, '0')}`);
    } catch (err: any) {
      setError('Failed to load plans and runs');
    } finally {
      setLoadingData(false);
    }
  };

  const filterRunsByPlan = () => {
    // Filter runs that use the selected plan
    setSubmittedRuns(prev => prev.filter(run => run.planId === selectedPlanId));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await api.post(`/sks/workspaces/${workspaceId}/lir-reports`, {
        planId: selectedPlanId,
        executionRunId: selectedRunId,
        reportNumber
      });

      setValidationData(res.data.report);
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create LIR report');
    } finally {
      setLoading(false);
    }
  };

  if (loadingData) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white dark:bg-slate-900 rounded-lg p-6">
          <p className="text-slate-600 dark:text-slate-400">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-slate-900 rounded-lg shadow-xl max-w-2xl w-full">
        <div className="border-b border-slate-200 dark:border-slate-800 p-6 flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Create SKS LIR Report</h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {error && (
            <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-lg p-4 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
            </div>
          )}

          <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-lg p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-900 dark:text-amber-100">Template Configuration Required</p>
              <p className="text-xs text-amber-800 dark:text-amber-200 mt-1">
                Report will be created with PENDING_TEMPLATE status until official SKS LIR template is configured.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Report Number *
            </label>
            <input
              type="text"
              value={reportNumber}
              onChange={(e) => setReportNumber(e.target.value)}
              required
              placeholder="LIR-001"
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Select Approved Inspection Plan *
            </label>
            <select
              value={selectedPlanId}
              onChange={(e) => {
                setSelectedPlanId(e.target.value);
                setSelectedRunId(''); // Reset run selection
              }}
              required
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            >
              <option value="">Choose a plan...</option>
              {approvedPlans.map(plan => (
                <option key={plan.id} value={plan.id}>
                  {plan.planNumber} Rev {plan.revision} - {plan.title}
                </option>
              ))}
            </select>
            {approvedPlans.length === 0 && (
              <p className="text-xs text-amber-600 mt-1">No approved plans available. Please approve a plan first.</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Select Submitted Inspection Run *
            </label>
            <select
              value={selectedRunId}
              onChange={(e) => setSelectedRunId(e.target.value)}
              required
              disabled={!selectedPlanId}
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-50"
            >
              <option value="">Choose a run...</option>
              {submittedRuns
                .filter(run => run.planId === selectedPlanId)
                .map(run => (
                  <option key={run.id} value={run.id}>
                    {run.runNumber} - {run.inspector?.name || 'No inspector'} ({run.status})
                  </option>
                ))}
            </select>
            {selectedPlanId && submittedRuns.filter(r => r.planId === selectedPlanId).length === 0 && (
              <p className="text-xs text-amber-600 mt-1">No submitted runs for this plan. Please complete an inspection run first.</p>
            )}
          </div>

          <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-lg p-4">
            <h4 className="text-sm font-semibold text-blue-900 dark:text-blue-100 mb-2">Report Creation Process</h4>
            <ul className="text-xs text-blue-800 dark:text-blue-200 space-y-1">
              <li>✓ System will validate that all plan items have observations</li>
              <li>✓ System will check for unresolved criteria or missing data</li>
              <li>✓ System will identify any failed measurements</li>
              <li>⚠ Report will be created with PENDING_TEMPLATE status</li>
              <li>⚠ Excel download will be available after template configuration</li>
            </ul>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !selectedPlanId || !selectedRunId}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Create Report
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
