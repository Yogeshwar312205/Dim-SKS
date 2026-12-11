import React, { useEffect, useState } from 'react';
import { FileText, AlertTriangle, Plus, Eye, Download } from 'lucide-react';
import api from '../services/api';
import { useAuthStore } from '../store/useAuthStore';
import type { SksLirReport } from '../types/inspectionPlan';
import { SksLirReportDialog } from '../components/Sks/SksLirReportDialog';

interface SksLirReportsProps {
  workspaceId: string;
}

export const SksLirReports: React.FC<SksLirReportsProps> = ({ workspaceId }) => {
  const { user } = useAuthStore();
  const [reports, setReports] = useState<SksLirReport[]>([]);
  const [selectedReport, setSelectedReport] = useState<SksLirReport | null>(null);
  const [reportDetails, setReportDetails] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [templateConfigured, setTemplateConfigured] = useState(true); // Default to true

  const canCreateReport = user && ['ADMIN', 'ENGINEER'].includes(user.role);

  useEffect(() => {
    if (!workspaceId) return;
    fetchReports();
    checkTemplateConfiguration();
  }, [workspaceId]);

  const checkTemplateConfiguration = async () => {
    try {
      const res = await api.get('/sks/template-config');
      setTemplateConfigured(res.data.configured);
    } catch (error) {
      console.error('Failed to check template config:', error);
      // Default to true if check fails
      setTemplateConfigured(true);
    }
  };

  const fetchReports = async () => {
    try {
      const res = await api.get(`/sks/workspaces/${workspaceId}/lir-reports`);
      setReports(res.data.reports);
    } catch (error) {
      console.error('Failed to load reports:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchReportDetails = async (reportId: string) => {
    try {
      const res = await api.get(`/sks/workspaces/${workspaceId}/lir-reports/${reportId}`);
      setReportDetails(res.data.report);
    } catch (error) {
      console.error('Failed to load report details:', error);
    }
  };

  const handleReportClick = async (report: SksLirReport) => {
    setSelectedReport(report);
    await fetchReportDetails(report.id);
  };

  const handleDownload = async (reportId: string) => {
    try {
      const res = await api.get(`/sks/workspaces/${workspaceId}/lir-reports/${reportId}/download`, {
        responseType: 'blob'
      });
      
      // Create download link
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${selectedReport?.reportNumber || 'report'}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to download report. Template may not be configured.');
    }
  };

  return (
    <div className="bg-slate-50 dark:bg-slate-950 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">SKS LIR Reports</h1>
          {canCreateReport && (
            <button
              onClick={() => setShowDialog(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              <Plus className="w-4 h-4" />
              Create Report
            </button>
          )}
        </div>

        {!templateConfigured && (
          <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-lg p-4 mb-6">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-amber-900 dark:text-amber-100">Official SKS LIR Template Required</p>
                <p className="text-sm text-amber-800 dark:text-amber-200 mt-1">
                  Report generation is pending official workbook template configuration. All infrastructure is ready.
                </p>
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <div>Loading...</div>
        ) : reports.length === 0 ? (
          <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
            <FileText className="w-12 h-12 mx-auto text-slate-400 mb-4" />
            <p className="text-slate-600 dark:text-slate-400">No LIR reports yet</p>
            {canCreateReport && (
              <button
                onClick={() => setShowDialog(true)}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                <Plus className="w-4 h-4" />
                Create First Report
              </button>
            )}
          </div>
        ) : (
          <div className="grid lg:grid-cols-2 gap-4">
            {/* Reports List */}
            <div className="space-y-4">
              {reports.map(report => (
                <div
                  key={report.id}
                  onClick={() => handleReportClick(report)}
                  className={`bg-white dark:bg-slate-900 rounded-lg border p-4 cursor-pointer transition-colors ${
                    selectedReport?.id === report.id
                      ? 'border-blue-500 dark:border-blue-600'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-semibold text-slate-900 dark:text-white">{report.reportNumber}</h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        Plan: {report.plan?.planNumber} Rev {report.plan?.revision}
                      </p>
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        Run: {report.executionRun?.runNumber}
                      </p>
                    </div>
                    <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                      report.status === 'GENERATED' ? 'bg-green-100 text-green-800' :
                      report.status === 'PENDING_TEMPLATE' ? 'bg-amber-100 text-amber-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                      {report.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Report Details */}
            <div className="sticky top-6">
              {selectedReport && reportDetails ? (
                <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">{reportDetails.reportNumber}</h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Status: <span className="font-medium">{reportDetails.status}</span>
                    </p>
                  </div>

                  {/* Plan & Run Info */}
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white mb-2">Associated Data</h3>
                    <div className="space-y-1 text-sm">
                      <p className="text-slate-600 dark:text-slate-400">
                        <span className="font-medium">Plan:</span> {reportDetails.plan?.planNumber} Rev {reportDetails.plan?.revision}
                      </p>
                      <p className="text-slate-600 dark:text-slate-400">
                        <span className="font-medium">Plan Title:</span> {reportDetails.plan?.title}
                      </p>
                      <p className="text-slate-600 dark:text-slate-400">
                        <span className="font-medium">Run:</span> {reportDetails.executionRun?.runNumber}
                      </p>
                      {reportDetails.executionRun?.inspectorName && (
                        <p className="text-slate-600 dark:text-slate-400">
                          <span className="font-medium">Inspector:</span> {reportDetails.executionRun.inspectorName}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Validation Metadata */}
                  {reportDetails.metadata && typeof reportDetails.metadata === 'string' && (
                    <div>
                      <h3 className="font-semibold text-slate-900 dark:text-white mb-2">Validation Results</h3>
                      <div className="bg-slate-50 dark:bg-slate-950/60 rounded-lg p-3 text-xs">
                        <pre className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                          {JSON.stringify(JSON.parse(reportDetails.metadata), null, 2)}
                        </pre>
                      </div>
                    </div>
                  )}

                  {/* Download Button */}
                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                    {reportDetails.status === 'GENERATED' ? (
                      <button
                        onClick={() => handleDownload(reportDetails.id)}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                      >
                        <Download className="w-4 h-4" />
                        Download Excel Report
                      </button>
                    ) : (
                      <div className="text-center py-3">
                        <AlertTriangle className="w-8 h-8 mx-auto text-amber-500 mb-2" />
                        <p className="text-sm text-slate-600 dark:text-slate-400">
                          Report is pending template configuration
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          Download will be available after official SKS LIR template is configured
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-6 text-center">
                  <Eye className="w-12 h-12 mx-auto text-slate-400 mb-4" />
                  <p className="text-slate-600 dark:text-slate-400">Select a report to view details</p>
                </div>
              )}
            </div>
          </div>
        )}

        {showDialog && (
          <SksLirReportDialog
            workspaceId={workspaceId}
            onClose={() => setShowDialog(false)}
            onSuccess={() => {
              setShowDialog(false);
              fetchReports();
            }}
          />
        )}
      </div>
    </div>
  );
};
