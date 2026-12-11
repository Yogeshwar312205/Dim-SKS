import React, { useState, useEffect } from 'react';
import { X, Save, AlertCircle, CheckCircle, XCircle, Clock } from 'lucide-react';
import api from '../../services/api';
import type { InspectionPlan, InspectionPlanItem, InspectionObservation } from '../../types/inspectionPlan';

interface InspectionExecutionDialogProps {
  workspaceId: string;
  runId?: string;
  onClose: () => void;
  onSuccess: () => void;
}

export const InspectionExecutionDialog: React.FC<InspectionExecutionDialogProps> = ({
  workspaceId,
  runId,
  onClose,
  onSuccess
}) => {
  const isNewRun = !runId;
  
  // Start run fields
  const [approvedPlans, setApprovedPlans] = useState<InspectionPlan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [runNumber, setRunNumber] = useState('');
  const [inspectorName, setInspectorName] = useState('');
  const [equipmentUsed, setEquipmentUsed] = useState('');
  const [environmentalConditions, setEnvironmentalConditions] = useState('');
  
  // Execution fields
  const [runDetails, setRunDetails] = useState<any>(null);
  const [observations, setObservations] = useState<Record<string, Record<number, string>>>({});
  const [observationNotes, setObservationNotes] = useState<Record<string, Record<number, string>>>({});
  
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<'start' | 'record' | 'submit'>(isNewRun ? 'start' : 'record');

  useEffect(() => {
    if (isNewRun) {
      loadApprovedPlans();
    } else {
      loadRunDetails();
    }
  }, []);

  const loadApprovedPlans = async () => {
    try {
      const res = await api.get(`/sks/workspaces/${workspaceId}/inspection-plans?status=APPROVED`);
      setApprovedPlans(res.data.plans || []);
    } catch (err: any) {
      setError('Failed to load inspection plans');
    } finally {
      setLoadingData(false);
    }
  };

  const loadRunDetails = async () => {
    if (!runId) return;
    try {
      const res = await api.get(`/sks/workspaces/${workspaceId}/inspection-execution/${runId}`);
      setRunDetails(res.data.run);
      
      // Initialize observations from existing data
      const obsMap: Record<string, Record<number, string>> = {};
      const notesMap: Record<string, Record<number, string>> = {};
      
      res.data.run.observations?.forEach((obs: InspectionObservation) => {
        if (!obsMap[obs.planItemId]) {
          obsMap[obs.planItemId] = {};
          notesMap[obs.planItemId] = {};
        }
        obsMap[obs.planItemId][obs.sampleIndex] = obs.actualValue || '';
        notesMap[obs.planItemId][obs.sampleIndex] = obs.remarks || '';
      });
      
      setObservations(obsMap);
      setObservationNotes(notesMap);
    } catch (err: any) {
      setError('Failed to load run details');
    } finally {
      setLoadingData(false);
    }
  };

  const handleStartRun = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await api.post(`/sks/workspaces/${workspaceId}/inspection-execution`, {
        planId: selectedPlanId,
        runNumber,
        inspectorName: inspectorName || undefined,
        equipmentUsed: equipmentUsed || undefined,
        environmentalConditions: environmentalConditions || undefined
      });

      setRunDetails(res.data.run);
      setStep('record');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to start inspection run');
    } finally {
      setLoading(false);
    }
  };

  const handleRecordObservation = async (planItemId: string, sampleIndex: number) => {
    setError(null);
    
    const value = observations[planItemId]?.[sampleIndex];
    const remarks = observationNotes[planItemId]?.[sampleIndex];

    console.log('Recording observation:', {
      runId: runDetails?.id,
      planItemId,
      sampleIndex,
      actualValue: value,
      remarks
    });

    if (!runDetails?.id) {
      setError('Run ID is missing. Please refresh and try again.');
      return;
    }

    try {
      const response = await api.post(`/sks/workspaces/${workspaceId}/inspection-execution/${runDetails.id}/observations`, {
        planItemId,
        sampleIndex,
        actualValue: value || undefined,
        remarks: remarks || undefined
      });

      console.log('Observation recorded:', response.data);

      // Reload run details to get updated evaluations
      await loadRunDetails();
    } catch (err: any) {
      console.error('Record observation error:', err);
      setError(err.response?.data?.error || err.message || 'Failed to record observation');
    }
  };

  const handleSubmitRun = async () => {
    setError(null);
    setLoading(true);

    try {
      await api.post(`/sks/workspaces/${workspaceId}/inspection-execution/${runDetails.id}/submit`, {
        completionNotes: 'Inspection completed'
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to submit run');
    } finally {
      setLoading(false);
    }
  };

  const getObservationStatus = (planItemId: string, sampleIndex: number): InspectionObservation | null => {
    return runDetails?.observations?.find(
      (obs: InspectionObservation) => 
        obs.planItemId === planItemId && obs.sampleIndex === sampleIndex
    ) || null;
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'PASS': return <CheckCircle className="w-4 h-4 text-green-600" />;
      case 'FAIL': return <XCircle className="w-4 h-4 text-red-600" />;
      case 'PENDING': return <Clock className="w-4 h-4 text-gray-400" />;
      case 'UNRESOLVED_CRITERIA': return <AlertCircle className="w-4 h-4 text-amber-600" />;
      default: return null;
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
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 p-6 flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {step === 'start' ? 'Start Inspection Run' : `Inspection Run: ${runDetails?.runNumber || runNumber}`}
          </h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {error && (
            <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-lg p-4 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
            </div>
          )}

          {/* Step 1: Start Run */}
          {step === 'start' && (
            <form onSubmit={handleStartRun} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Select Approved Plan *
                </label>
                <select
                  value={selectedPlanId}
                  onChange={(e) => setSelectedPlanId(e.target.value)}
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
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Run Number *
                </label>
                <input
                  type="text"
                  value={runNumber}
                  onChange={(e) => setRunNumber(e.target.value)}
                  required
                  placeholder="RUN-001"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Inspector Name
                </label>
                <input
                  type="text"
                  value={inspectorName}
                  onChange={(e) => setInspectorName(e.target.value)}
                  placeholder="John Smith"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Equipment Used
                </label>
                <input
                  type="text"
                  value={equipmentUsed}
                  onChange={(e) => setEquipmentUsed(e.target.value)}
                  placeholder="Mitutoyo Caliper #12345"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Environmental Conditions
                </label>
                <input
                  type="text"
                  value={environmentalConditions}
                  onChange={(e) => setEnvironmentalConditions(e.target.value)}
                  placeholder="Temperature: 20°C, Humidity: 45%"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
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
                  disabled={loading}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {loading ? 'Starting...' : 'Start Run'}
                </button>
              </div>
            </form>
          )}

          {/* Step 2: Record Observations */}
          {step === 'record' && runDetails && (
            <div className="space-y-4">
              <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-lg p-4">
                <p className="text-sm text-blue-900 dark:text-blue-100">
                  Recording observations for plan: <strong>{runDetails.plan?.planNumber} Rev {runDetails.plan?.revision}</strong>
                </p>
              </div>

              {runDetails.plan?.items?.map((item: InspectionPlanItem) => (
                <div key={item.id} className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      Item #{item.sequence} - {item.characteristicName}
                    </div>
                    <div className="text-sm text-slate-600 dark:text-slate-400">
                      {item.specification} {item.unit} (± {item.upperTolerance}/{item.lowerTolerance})
                    </div>
                    {item.measurementMethod && (
                      <div className="text-xs text-slate-500">Method: {item.measurementMethod}</div>
                    )}
                  </div>

                  {/* Samples */}
                  {Array.from({ length: item.sampleSize || 1 }, (_, sampleIndex) => {
                    const sampleNum = sampleIndex + 1;
                    const obs = getObservationStatus(item.id, sampleNum);
                    
                    return (
                      <div key={sampleNum} className="grid grid-cols-[1fr,2fr,auto] gap-2 items-start">
                        <div className="text-sm font-medium text-slate-700 dark:text-slate-300 pt-2">
                          Sample {sampleNum}:
                        </div>
                        <div className="space-y-1">
                          <input
                            type="text"
                            value={observations[item.id]?.[sampleNum] || ''}
                            onChange={(e) => {
                              setObservations({
                                ...observations,
                                [item.id]: {
                                  ...observations[item.id],
                                  [sampleNum]: e.target.value
                                }
                              });
                            }}
                            placeholder="Enter measurement"
                            className="w-full px-2 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                          />
                          <input
                            type="text"
                            value={observationNotes[item.id]?.[sampleNum] || ''}
                            onChange={(e) => {
                              setObservationNotes({
                                ...observationNotes,
                                [item.id]: {
                                  ...observationNotes[item.id],
                                  [sampleNum]: e.target.value
                                }
                              });
                            }}
                            placeholder="Optional notes"
                            className="w-full px-2 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          {obs ? (
                            <div className="flex items-center gap-1">
                              {getStatusIcon(obs.evaluationStatus)}
                              <span className={`text-xs font-medium ${
                                obs.evaluationStatus === 'PASS' ? 'text-green-600' :
                                obs.evaluationStatus === 'FAIL' ? 'text-red-600' :
                                obs.evaluationStatus === 'PENDING' ? 'text-gray-600' :
                                'text-amber-600'
                              }`}>
                                {obs.evaluationStatus}
                              </span>
                            </div>
                          ) : (
                            <button
                              onClick={() => handleRecordObservation(item.id, sampleNum)}
                              disabled={!observations[item.id]?.[sampleNum]}
                              className="px-2 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
                            >
                              Record
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  onClick={handleSubmitRun}
                  disabled={loading}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
                >
                  {loading ? 'Submitting...' : 'Submit Run'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
