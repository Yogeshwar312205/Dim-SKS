import React, { useState, useEffect } from 'react';
import { X, FileText, AlertCircle, Download, CheckCircle } from 'lucide-react';
import api from '../../services/api';

interface EngineeringAnalysisLirDialogProps {
  analysisRunId: string;
  workspaceId: string;
  onClose: () => void;
}

export const EngineeringAnalysisLirDialog: React.FC<EngineeringAnalysisLirDialogProps> = ({
  analysisRunId,
  workspaceId,
  onClose
}) => {
  // Report metadata
  const [reportNumber, setReportNumber] = useState('');
  const [inspectionDate, setInspectionDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [customerName, setCustomerName] = useState('');
  const [partDescription, setPartDescription] = useState('');
  const [partNumber, setPartNumber] = useState('');
  const [lotBatchNumber, setLotBatchNumber] = useState('');
  const [sksDrawingNumber, setSksDrawingNumber] = useState('');
  const [sksDrawingRevision, setSksDrawingRevision] = useState('');
  const [customerDrawingRevision, setCustomerDrawingRevision] = useState('');
  const [inspectorName, setInspectorName] = useState('');
  const [engineerName, setEngineerName] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [generatingExcel, setGeneratingExcel] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [observationStats, setObservationStats] = useState<any>(null);

  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    try {
      // Get next report number
      try {
        const reportsRes = await api.get(`/sks/lir-reports/workspace/${workspaceId}`);
        const nextNum = (reportsRes.data.reports?.length || 0) + 1;
        setReportNumber(`LIR-${new Date().getFullYear()}-${String(nextNum).padStart(3, '0')}`);
      } catch (err) {
        // If can't get existing reports, default to -001
        setReportNumber(`LIR-${new Date().getFullYear()}-001`);
      }
      
      // Get analysis run data to pre-fill
      try {
        const runRes = await api.get(`/sks/workspaces/analysis-runs/${analysisRunId}`);
        const run = runRes.data.run;
        
        // Calculate observation statistics
        if (run?.candidates) {
          const candidates = run.candidates.filter((c: any) => !c.isDeleted);
          const withObservations = candidates.filter((c: any) => 
            c.observation1 !== null || c.observation2 !== null || 
            c.observation3 !== null || c.observation4 !== null || 
            c.observation5 !== null
          );
          const withMMR = candidates.filter((c: any) => c.mmr !== null);
          const fullyCompleted = candidates.filter((c: any) =>
            c.observation1 !== null && c.observation2 !== null &&
            c.observation3 !== null && c.observation4 !== null &&
            c.observation5 !== null && c.mmr !== null
          );
          
          setObservationStats({
            total: candidates.length,
            withObservations: withObservations.length,
            withMMR: withMMR.length,
            fullyCompleted: fullyCompleted.length
          });
        }
        
        // Try to get session data from the run's workspace
        if (run?.workspace?.session) {
          const session = run.workspace.session;
          setPartNumber(session.partNumber || '');
          setPartDescription(session.partName || '');
          setSksDrawingNumber(session.drawing?.name || '');
          setSksDrawingRevision(session.revision || '');
        }
      } catch (err) {
        console.warn('Could not pre-fill form data:', err);
        // Not fatal - user can fill manually
      }
    } catch (err) {
      console.error('Failed to load initial data:', err);
    }
  };

  const handleGeneratePdf = async () => {
    setGeneratingPdf(true);
    setError(null);
    
    try {
      const response = await api.post(
        `/sks/lir-direct/generate-pdf`,
        {
          analysisRunId,
          reportNumber,
          inspectionDate,
          customerName,
          partDescription,
          partNumber,
          lotBatchNumber,
          sksDrawingNumber,
          sksDrawingRevision,
          customerDrawingRevision,
          inspectorName,
          engineerName
        },
        { responseType: 'blob' }
      );
      
      // Download PDF
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${reportNumber}_Layout_Inspection_Report.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to generate PDF');
    } finally {
      setGeneratingPdf(false);
    }
  };

  const handleGenerateExcel = async () => {
    setGeneratingExcel(true);
    setError(null);
    
    try {
      const response = await api.post(
        `/sks/lir-direct/generate-excel`,
        {
          analysisRunId,
          reportNumber,
          inspectionDate,
          customerName,
          partDescription,
          partNumber,
          lotBatchNumber,
          sksDrawingNumber,
          sksDrawingRevision,
          customerDrawingRevision,
          inspectorName,
          engineerName
        },
        { responseType: 'blob' }
      );
      
      // Download Excel
      const blob = new Blob([response.data], { 
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${reportNumber}_Layout_Inspection_Report.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to generate Excel');
    } finally {
      setGeneratingExcel(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-lg shadow-xl max-w-3xl w-full my-8">
        <div className="border-b border-slate-200 dark:border-slate-800 p-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FileText className="w-6 h-6 text-blue-600" />
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Generate Layout Inspection Report (LIR)
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Single-step form: Fill metadata and generate directly */}
        <form onSubmit={(e) => { e.preventDefault(); /* No submission needed */ }} className="p-6 space-y-6">
          {error && (
            <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-lg p-4 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
            </div>
          )}

          <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-lg p-4">
            <p className="text-sm text-blue-900 dark:text-blue-100 font-semibold mb-2">
              📝 Before Generating Report:
            </p>
            <ol className="text-sm text-blue-800 dark:text-blue-200 space-y-1 list-decimal list-inside">
              <li>Enter <strong>5 observations</strong> for each characteristic in the Engineering Analysis Panel below</li>
              <li>Select <strong>MMR</strong> (measuring equipment) for each characteristic</li>
              <li>Fill in this form with report metadata</li>
              <li>Click Generate PDF or Generate Excel</li>
            </ol>
            <p className="text-xs text-blue-700 dark:text-blue-300 mt-2">
              💡 Tip: Observations and MMR values entered below will automatically appear in the generated report.
            </p>
          </div>

          {/* Observation Status Summary */}
          {observationStats && (
            <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
                Observation Entry Status
              </h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-600 dark:text-slate-400">Total Characteristics:</span>
                  <span className="ml-2 font-semibold text-slate-900 dark:text-white">
                    {observationStats.total}
                  </span>
                </div>
                <div>
                  <span className="text-slate-600 dark:text-slate-400">With Observations:</span>
                  <span className={`ml-2 font-semibold ${
                    observationStats.withObservations > 0 ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {observationStats.withObservations}
                  </span>
                </div>
                <div>
                  <span className="text-slate-600 dark:text-slate-400">With MMR:</span>
                  <span className={`ml-2 font-semibold ${
                    observationStats.withMMR > 0 ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {observationStats.withMMR}
                  </span>
                </div>
                <div>
                  <span className="text-slate-600 dark:text-slate-400">Fully Completed:</span>
                  <span className={`ml-2 font-semibold ${
                    observationStats.fullyCompleted > 0 ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {observationStats.fullyCompleted}
                  </span>
                </div>
              </div>
              
              {observationStats.fullyCompleted === 0 && (
                <div className="mt-3 bg-yellow-50 dark:bg-yellow-950/30 border border-yellow-200 dark:border-yellow-900 rounded px-3 py-2">
                  <p className="text-xs text-yellow-800 dark:text-yellow-200">
                    ⚠️ <strong>Warning:</strong> No characteristics have complete observations. The report will contain empty observation columns.
                  </p>
                </div>
              )}
            </div>
          )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Report Number *
                </label>
                <input
                  type="text"
                  value={reportNumber}
                  onChange={(e) => setReportNumber(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Inspection Date *
                </label>
                <input
                  type="date"
                  value={inspectionDate}
                  onChange={(e) => setInspectionDate(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Customer Name *
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                required
                placeholder="ABC Manufacturing Ltd."
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Part Description *
                </label>
                <input
                  type="text"
                  value={partDescription}
                  onChange={(e) => setPartDescription(e.target.value)}
                  required
                  placeholder="Hex Bolt M10x1.5"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Part Number *
                </label>
                <input
                  type="text"
                  value={partNumber}
                  onChange={(e) => setPartNumber(e.target.value)}
                  required
                  placeholder="ABC-12345-01"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Lot/Batch Number *
              </label>
              <input
                type="text"
                value={lotBatchNumber}
                onChange={(e) => setLotBatchNumber(e.target.value)}
                required
                placeholder="LOT-2024-001"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  SKS Drawing Number *
                </label>
                <input
                  type="text"
                  value={sksDrawingNumber}
                  onChange={(e) => setSksDrawingNumber(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  SKS Drawing Rev *
                </label>
                <input
                  type="text"
                  value={sksDrawingRevision}
                  onChange={(e) => setSksDrawingRevision(e.target.value)}
                  required
                  placeholder="A"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Customer Dwg Rev
                </label>
                <input
                  type="text"
                  value={customerDrawingRevision}
                  onChange={(e) => setCustomerDrawingRevision(e.target.value)}
                  placeholder="01"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Inspector Name *
                </label>
                <input
                  type="text"
                  value={inspectorName}
                  onChange={(e) => setInspectorName(e.target.value)}
                  required
                  placeholder="John Doe"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Engineer Name *
                </label>
                <input
                  type="text"
                  value={engineerName}
                  onChange={(e) => setEngineerName(e.target.value)}
                  required
                  placeholder="Jane Smith"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium"
              >
                Cancel
              </button>
              
              <button
                type="button"
                onClick={handleGeneratePdf}
                disabled={generatingPdf}
                className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 text-sm font-medium"
              >
                {generatingPdf ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Generating PDF...
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    Generate PDF
                  </>
                )}
              </button>
              
              <button
                type="button"
                onClick={handleGenerateExcel}
                disabled={generatingExcel}
                className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 text-sm font-medium"
              >
                {generatingExcel ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Generating Excel...
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    Generate Excel
                  </>
                )}
              </button>
            </div>
          </form>
      </div>
    </div>
  );
};
