import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, Save, AlertCircle } from 'lucide-react';
import api from '../../services/api';
import type { InspectionPlan, InspectionPlanItem } from '../../types/inspectionPlan';
import { Characteristic, CharacteristicMapping } from '../../types/characteristicMapping';
import { listCharacteristics, listCharacteristicMappings } from '../../services/characteristicMappingApi';

interface InspectionPlanDialogProps {
  workspaceId: string;
  plan?: InspectionPlan | null;
  onClose: () => void;
  onSuccess: () => void;
}

export const InspectionPlanDialog: React.FC<InspectionPlanDialogProps> = ({
  workspaceId,
  plan,
  onClose,
  onSuccess
}) => {
  const isEditing = Boolean(plan);
  const isApproved = plan?.status === 'APPROVED';
  
  // Plan fields
  const [title, setTitle] = useState(plan?.title || '');
  const [planNumber, setPlanNumber] = useState(plan?.planNumber || '');
  const [revision, setRevision] = useState(plan?.revision || 'A');
  const [description, setDescription] = useState(plan?.description || '');
  
  // Items
  const [items, setItems] = useState<Partial<InspectionPlanItem>[]>([]);
  const [characteristics, setCharacteristics] = useState<Characteristic[]>([]);
  const [mappings, setMappings] = useState<CharacteristicMapping[]>([]);
  
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadCharacteristicsAndMappings();
    if (plan) {
      loadPlanItems();
    } else {
      setLoadingData(false);
    }
  }, [plan]);

  const loadCharacteristicsAndMappings = async () => {
    try {
      const [charsRes, mappingsRes] = await Promise.all([
        listCharacteristics(workspaceId),
        listCharacteristicMappings(workspaceId)
      ]);
      setCharacteristics(charsRes.characteristics);
      setMappings(mappingsRes.mappings);
    } catch (err: any) {
      console.error('Failed to load characteristics:', err);
    }
  };

  const loadPlanItems = async () => {
    if (!plan) return;
    try {
      const res = await api.get(`/sks/workspaces/${workspaceId}/inspection-plans/${plan.id}`);
      setItems(res.data.plan.items || []);
    } catch (err: any) {
      console.error('Failed to load plan items:', err);
    } finally {
      setLoadingData(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (isEditing) {
        // Cannot edit approved plans
        setError('Cannot modify an approved plan. Create a new revision instead.');
        return;
      }

      // Create plan
      const planRes = await api.post(`/sks/workspaces/${workspaceId}/inspection-plans`, {
        title,
        planNumber,
        revision,
        description: description || undefined,
        status: 'DRAFT'
      });

      const newPlanId = planRes.data.plan.id;

      // Add items
      for (const item of items) {
        await api.post(`/sks/workspaces/${workspaceId}/inspection-plans/${newPlanId}/items`, {
          characteristicId: item.characteristicId || undefined,
          mappingId: item.mappingId || undefined,
          characteristicNumber: item.characteristicNumber || undefined,
          characteristicName: item.characteristicName || 'Unnamed Characteristic',
          drawingReference: item.drawingReference || undefined,
          nomenclatureReference: item.nomenclatureReference || undefined,
          lirReference: item.lirReference || undefined,
          specification: item.specification || undefined,
          upperTolerance: item.upperTolerance !== undefined ? item.upperTolerance : undefined,
          lowerTolerance: item.lowerTolerance !== undefined ? item.lowerTolerance : undefined,
          unit: item.unit || undefined,
          measurementMethod: item.measurementMethod || 'DIMENSIONAL',
          instrumentRequirement: item.instrumentRequirement || undefined,
          inspectionType: item.inspectionType || 'FIRST_ARTICLE',
          acceptanceCriteria: item.acceptanceCriteria || 'Within tolerance',
          sampleSize: item.sampleSize || 1,
          remarks: item.remarks || undefined
        });
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to save inspection plan');
    } finally {
      setLoading(false);
    }
  };

  const addItem = () => {
    setItems([
      ...items,
      {
        sequence: items.length + 1,
        characteristicName: '',
        measurementMethod: 'DIMENSIONAL',
        inspectionType: 'FIRST_ARTICLE',
        sampleSize: 1
      }
    ]);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
    // Update sequence numbers
    setItems(items.filter((_, i) => i !== index).map((item, idx) => ({
      ...item,
      sequence: idx + 1
    })));
  };

  const updateItem = (index: number, field: string, value: any) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
    setItems(updated);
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
            {isEditing && plan ? plan.title : 'Create Inspection Plan'}
          </h2>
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

          {/* Plan Details */}
          <div className="space-y-4">
            <h3 className="font-semibold text-slate-900 dark:text-white">Plan Details</h3>
            
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={isApproved}
                required
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-50"
                placeholder="First Article Inspection Plan"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Plan Number *
                </label>
                <input
                  type="text"
                  value={planNumber}
                  onChange={(e) => setPlanNumber(e.target.value)}
                  disabled={isApproved}
                  required
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-50"
                  placeholder="IP-001"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Revision *
                </label>
                <input
                  type="text"
                  value={revision}
                  onChange={(e) => setRevision(e.target.value)}
                  disabled={isApproved}
                  required
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-50"
                  placeholder="A"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={isApproved}
                rows={3}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-50"
                placeholder="Detailed description of inspection plan..."
              />
            </div>
          </div>

          {/* Plan Items */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-900 dark:text-white">Inspection Items</h3>
              {!isApproved && (
                <button
                  type="button"
                  onClick={addItem}
                  className="inline-flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700"
                >
                  <Plus className="w-4 h-4" />
                  Add Item
                </button>
              )}
            </div>

            {items.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-8">No items yet. Add items to define what to inspect.</p>
            ) : (
              <div className="space-y-4">
                {items.map((item, index) => (
                  <div key={index} className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                        Item #{item.sequence}
                      </span>
                      {!isApproved && (
                        <button
                          type="button"
                          onClick={() => removeItem(index)}
                          className="text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Specification (Nominal)
                        </label>
                        <input
                          type="text"
                          value={item.specification || ''}
                          onChange={(e) => updateItem(index, 'specification', e.target.value)}
                          disabled={isApproved}
                          className="w-full px-2 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-50"
                          placeholder="25.4"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Unit
                        </label>
                        <input
                          type="text"
                          value={item.unit || ''}
                          onChange={(e) => updateItem(index, 'unit', e.target.value)}
                          disabled={isApproved}
                          className="w-full px-2 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-50"
                          placeholder="mm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Upper Tolerance (+)
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={item.upperTolerance ?? ''}
                          onChange={(e) => updateItem(index, 'upperTolerance', e.target.value ? parseFloat(e.target.value) : null)}
                          disabled={isApproved}
                          className="w-full px-2 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-50"
                          placeholder="0.1"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Lower Tolerance (-)
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={item.lowerTolerance ?? ''}
                          onChange={(e) => updateItem(index, 'lowerTolerance', e.target.value ? parseFloat(e.target.value) : null)}
                          disabled={isApproved}
                          className="w-full px-2 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-50"
                          placeholder="0.1"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Characteristic Name *
                        </label>
                        <input
                          type="text"
                          value={item.characteristicName || ''}
                          onChange={(e) => updateItem(index, 'characteristicName', e.target.value)}
                          disabled={isApproved}
                          required
                          className="w-full px-2 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-50"
                          placeholder="Length"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Measurement Method *
                        </label>
                        <select
                          value={item.measurementMethod || 'DIMENSIONAL'}
                          onChange={(e) => updateItem(index, 'measurementMethod', e.target.value)}
                          disabled={isApproved}
                          required
                          className="w-full px-2 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-50"
                        >
                          <option value="DIMENSIONAL">DIMENSIONAL</option>
                          <option value="VISUAL">VISUAL</option>
                          <option value="FUNCTIONAL">FUNCTIONAL</option>
                          <option value="COORDINATE">COORDINATE</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Inspection Type *
                        </label>
                        <select
                          value={item.inspectionType || 'FIRST_ARTICLE'}
                          onChange={(e) => updateItem(index, 'inspectionType', e.target.value)}
                          disabled={isApproved}
                          required
                          className="w-full px-2 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-50"
                        >
                          <option value="FIRST_ARTICLE">FIRST_ARTICLE</option>
                          <option value="PRODUCTION">PRODUCTION</option>
                          <option value="FINAL">FINAL</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Sample Size
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={item.sampleSize || 1}
                          onChange={(e) => updateItem(index, 'sampleSize', parseInt(e.target.value))}
                          disabled={isApproved}
                          className="w-full px-2 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-50"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Acceptance Criteria
                      </label>
                      <input
                        type="text"
                        value={item.acceptanceCriteria || ''}
                        onChange={(e) => updateItem(index, 'acceptanceCriteria', e.target.value)}
                        disabled={isApproved}
                        className="w-full px-2 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-50"
                        placeholder="All samples within tolerance"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          {!isApproved && (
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
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Create Plan
                  </>
                )}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
