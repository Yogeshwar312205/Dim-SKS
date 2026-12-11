import React, { useEffect, useState } from 'react';
import { FileText, Plus, CheckCircle, XCircle, Eye, Send } from 'lucide-react';
import api from '../services/api';
import { useAuthStore } from '../store/useAuthStore';
import type { InspectionPlan, InspectionPlanItem } from '../types/inspectionPlan';
import { InspectionPlanDialog } from '../components/Sks/InspectionPlanDialog';

interface InspectionPlansProps {
  workspaceId: string;
}

export const InspectionPlans: React.FC<InspectionPlansProps> = ({ workspaceId }) => {
  const { user } = useAuthStore();
  const [plans, setPlans] = useState<InspectionPlan[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<InspectionPlan | null>(null);
  const [planDetails, setPlanDetails] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [reviewComment, setReviewComment] = useState('');
  const [error, setError] = useState<string | null>(null);

  const canManagePlans = user && ['ADMIN', 'ENGINEER'].includes(user.role);
  const canApprovePlans = user && ['ADMIN', 'ENGINEER'].includes(user.role);

  useEffect(() => {
    if (!workspaceId) return;
    fetchPlans();
  }, [workspaceId]);

  const fetchPlans = async () => {
    try {
      const res = await api.get(`/sks/workspaces/${workspaceId}/inspection-plans`);
      setPlans(res.data.plans);
    } catch (error) {
      console.error('Failed to load plans:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchPlanDetails = async (planId: string) => {
    try {
      const res = await api.get(`/sks/workspaces/${workspaceId}/inspection-plans/${planId}`);
      setPlanDetails(res.data.plan);
    } catch (error) {
      console.error('Failed to load plan details:', error);
    }
  };

  const handlePlanClick = async (plan: InspectionPlan) => {
    setSelectedPlan(plan);
    await fetchPlanDetails(plan.id);
  };

  const handleReview = async (action: 'APPROVE' | 'REJECT' | 'REQUEST_CHANGES') => {
    if (!selectedPlan) return;
    setReviewing(true);
    setError(null);

    try {
      await api.post(`/sks/workspaces/${workspaceId}/inspection-plans/${selectedPlan.id}/reviews`, {
        action,
        comment: reviewComment || undefined
      });
      
      setReviewComment('');
      setSelectedPlan(null);
      setPlanDetails(null);
      await fetchPlans();
    } catch (err: any) {
      setError(err.response?.data?.error || `Failed to ${action} plan`);
    } finally {
      setReviewing(false);
    }
  };

  return (
    <div className="bg-slate-50 dark:bg-slate-950 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Inspection Plans</h1>
          {canManagePlans && (
            <button
              onClick={() => setShowDialog(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              <Plus className="w-4 h-4" />
              New Plan
            </button>
          )}
        </div>

        {loading ? (
          <div>Loading...</div>
        ) : plans.length === 0 ? (
          <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
            <FileText className="w-12 h-12 mx-auto text-slate-400 mb-4" />
            <p className="text-slate-600 dark:text-slate-400">No inspection plans yet</p>
            {canManagePlans && (
              <button
                onClick={() => setShowDialog(true)}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                <Plus className="w-4 h-4" />
                Create First Plan
              </button>
            )}
          </div>
        ) : (
          <div className="grid lg:grid-cols-2 gap-4">
            {/* Plans List */}
            <div className="space-y-4">
              {plans.map(plan => (
                <div
                  key={plan.id}
                  onClick={() => handlePlanClick(plan)}
                  className={`bg-white dark:bg-slate-900 rounded-lg border p-4 cursor-pointer transition-colors ${
                    selectedPlan?.id === plan.id
                      ? 'border-blue-500 dark:border-blue-600'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-semibold text-slate-900 dark:text-white">{plan.title}</h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        {plan.planNumber} Rev {plan.revision}
                      </p>
                      <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                        {plan._count?.items || 0} items
                      </p>
                    </div>
                    <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                      plan.status === 'APPROVED' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' :
                      plan.status === 'DRAFT' ? 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200' :
                      plan.status === 'IN_REVIEW' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200' :
                      'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                    }`}>
                      {plan.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Plan Details */}
            <div className="sticky top-6">
              {selectedPlan && planDetails ? (
                <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">{planDetails.title}</h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      {planDetails.planNumber} Rev {planDetails.revision}
                    </p>
                    {planDetails.description && (
                      <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">{planDetails.description}</p>
                    )}
                  </div>

                  {error && (
                    <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-lg p-3 text-sm text-red-800 dark:text-red-200">
                      {error}
                    </div>
                  )}

                  {/* Items */}
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white mb-3">Items ({planDetails.items?.length || 0})</h3>
                    <div className="space-y-3 max-h-96 overflow-y-auto">
                      {planDetails.items?.map((item: InspectionPlanItem, idx: number) => (
                        <div key={item.id} className="border border-slate-200 dark:border-slate-800 rounded p-3 text-sm">
                          <div className="font-medium text-slate-900 dark:text-white">#{item.sequence} {item.characteristicName || item.specification ? `${item.characteristicName || item.specification} ` : ''}{item.unit || ''}</div>
                          {(item.upperTolerance !== null || item.lowerTolerance !== null) && (
                            <div className="text-slate-600 dark:text-slate-400">
                              Tolerance: +{item.upperTolerance || 0} / -{item.lowerTolerance || 0}
                            </div>
                          )}
                          {item.measurementMethod && (
                            <div className="text-slate-600 dark:text-slate-400">Method: {item.measurementMethod}</div>
                          )}
                          {item.sampleSize && (
                            <div className="text-slate-600 dark:text-slate-400">Samples: {item.sampleSize}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Review Actions */}
                  {canApprovePlans && selectedPlan.status !== 'APPROVED' && (
                    <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Review Comment
                        </label>
                        <textarea
                          value={reviewComment}
                          onChange={(e) => setReviewComment(e.target.value)}
                          rows={2}
                          className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                          placeholder="Optional comment..."
                        />
                      </div>

                      <div className="flex gap-2">
                        {selectedPlan.status === 'DRAFT' && canApprovePlans && (
                          <>
                            <button
                              onClick={() => handleReview('APPROVE')}
                              disabled={reviewing}
                              className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 disabled:opacity-50"
                            >
                              <CheckCircle className="w-4 h-4" />
                              {reviewing ? 'Approving...' : 'Approve Plan'}
                            </button>
                            <button
                              onClick={() => handleReview('REJECT')}
                              disabled={reviewing}
                              className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 bg-red-600 text-white text-sm rounded-lg hover:bg-red-700 disabled:opacity-50"
                            >
                              <XCircle className="w-4 h-4" />
                              {reviewing ? 'Rejecting...' : 'Reject Plan'}
                            </button>
                            <button
                              onClick={() => handleReview('REQUEST_CHANGES')}
                              disabled={reviewing}
                              className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 bg-amber-600 text-white text-sm rounded-lg hover:bg-amber-700 disabled:opacity-50"
                            >
                              <Send className="w-4 h-4" />
                              {reviewing ? 'Requesting...' : 'Request Changes'}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-6 text-center">
                  <Eye className="w-12 h-12 mx-auto text-slate-400 mb-4" />
                  <p className="text-slate-600 dark:text-slate-400">Select a plan to view details</p>
                </div>
              )}
            </div>
          </div>
        )}

        {showDialog && (
          <InspectionPlanDialog
            workspaceId={workspaceId}
            onClose={() => setShowDialog(false)}
            onSuccess={() => {
              setShowDialog(false);
              fetchPlans();
            }}
          />
        )}
      </div>
    </div>
  );
};
