import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '../components/Common/Badge';
import { 
  CheckSquare, 
  ArrowRight, 
  User, 
  Calendar, 
  Target,
  Brain,
  CheckCircle,
  Link2,
  ClipboardList,
  PlayCircle,
  FileText
} from 'lucide-react';
import api from '../services/api';

interface SksInspectionSession {
  id: string;
  name: string;
  status: string;
  partNumber: string;
  partName: string;
  batchNumber: string;
  revision: string;
  createdAt: string;
  updatedAt: string;
  createdBy: {
    id: string;
    name: string;
    email: string;
  };
  _count: {
    balloons: number;
  };
  sksWorkspace: {
    id: string;
    _count: {
      engineeringAnalysisRuns: number;
      characteristicMappings: number;
      inspectionPlans: number;
      inspectionExecutionRuns: number;
      sksLirReports: number;
    };
  };
  drawing: {
    name: string;
    revision: string;
  };
}

export const SksInspectionSessions: React.FC = () => {
  const [sessions, setSessions] = useState<SksInspectionSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    fetchSessions();
  }, []);

  const fetchSessions = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.get('/sks-inspection-sessions');
      setSessions(res.data.sessions);
    } catch (err: any) {
      console.error('Failed to fetch SKS inspection sessions:', err);
      setError(err.response?.data?.error || 'Failed to load SKS inspection sessions');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenWorkspace = (sessionId: string) => {
    navigate(`/sks-workspace?sessionId=${sessionId}`);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'DRAFT':
        return 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
      case 'IN_PROGRESS':
        return 'bg-blue-100 text-blue-700 border-blue-300 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-700';
      case 'COMPLETED':
        return 'bg-green-100 text-green-700 border-green-300 dark:bg-green-950 dark:text-green-300 dark:border-green-700';
      case 'APPROVED':
        return 'bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-700';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
    }
  };

  return (
    <div className="flex-1 p-6 overflow-auto bg-slate-50 dark:bg-slate-950 space-y-6 transition-colors text-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="flex items-center justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-wide font-display">
            SKS Inspection Sessions
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Manage SKS inspection sessions with engineering analysis, characteristic mapping, and inspection planning.
          </p>
        </div>
        <button
          onClick={() => navigate('/sks-workspace')}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-colors flex items-center gap-2"
        >
          <CheckSquare className="w-4 h-4" />
          New SKS Session
        </button>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-lg p-4">
          <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
        </div>
      )}

      {/* Loading State */}
      {loading ? (
        <div className="py-12 text-center text-slate-500">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-slate-300 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400"></div>
          <p className="mt-4 text-sm">Loading SKS inspection sessions...</p>
        </div>
      ) : sessions.length === 0 ? (
        // Empty State
        <div className="py-16 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
          <CheckSquare className="w-12 h-12 text-slate-400 mx-auto" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">No SKS Inspection Sessions</h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            You haven't created any SKS inspection sessions yet. Click "New SKS Session" to get started with engineering analysis and characteristic mapping.
          </p>
        </div>
      ) : (
        // Sessions List
        <div className="space-y-3">
          {sessions.map((session) => (
            <div
              key={session.id}
              onClick={() => handleOpenWorkspace(session.id)}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 hover:border-blue-500 cursor-pointer transition-all hover:translate-x-1 shadow-sm"
            >
              {/* Header Section */}
              <div className="flex items-start justify-between gap-4 mb-4">
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center gap-3">
                    <h3 className="font-bold text-base text-slate-900 dark:text-white">
                      {session.name}
                    </h3>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${getStatusColor(session.status)}`}>
                      {session.status}
                    </span>
                  </div>

                  {/* Part Details */}
                  <div className="text-xs text-slate-600 dark:text-slate-400 font-mono flex flex-wrap items-center gap-4">
                    <span>
                      Part No: <strong className="text-slate-800 dark:text-slate-200">{session.partNumber}</strong>
                    </span>
                    <span>
                      Part Name: <strong className="text-slate-800 dark:text-slate-200">{session.partName}</strong>
                    </span>
                    <span>
                      Batch: <strong className="text-slate-800 dark:text-slate-200">{session.batchNumber}</strong>
                    </span>
                    <span>
                      Rev: <strong className="text-cyan-600 dark:text-cyan-400 font-bold">{session.revision}</strong>
                    </span>
                  </div>

                  {/* Meta Info */}
                  <div className="text-[11px] text-slate-500 font-mono flex items-center gap-4 pt-0.5">
                    <span className="flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-slate-400" /> 
                      Inspector: {session.createdBy?.name}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" /> 
                      Created: {new Date(session.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                {/* Open Button */}
                <div className="p-2.5 bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 rounded-xl shrink-0">
                  <ArrowRight className="w-5 h-5" />
                </div>
              </div>

              {/* Divider */}
              <div className="border-t border-slate-200 dark:border-slate-800 my-4"></div>

              {/* SKS Metrics Grid */}
              <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
                {/* Balloons */}
                <div className="text-center p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                  <Target className="w-5 h-5 text-blue-600 dark:text-blue-400 mx-auto mb-1" />
                  <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">
                    {session._count.balloons}
                  </div>
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">Balloons</div>
                </div>

                {/* Engineering Analysis Runs */}
                <div className="text-center p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                  <Brain className="w-5 h-5 text-purple-600 dark:text-purple-400 mx-auto mb-1" />
                  <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">
                    {session.sksWorkspace?._count?.engineeringAnalysisRuns || 0}
                  </div>
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">AI Runs</div>
                </div>

                {/* Characteristic Mappings */}
                <div className="text-center p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                  <Link2 className="w-5 h-5 text-cyan-600 dark:text-cyan-400 mx-auto mb-1" />
                  <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">
                    {session.sksWorkspace?._count?.characteristicMappings || 0}
                  </div>
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">Mappings</div>
                </div>

                {/* Inspection Plans */}
                <div className="text-center p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                  <ClipboardList className="w-5 h-5 text-amber-600 dark:text-amber-400 mx-auto mb-1" />
                  <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">
                    {session.sksWorkspace?._count?.inspectionPlans || 0}
                  </div>
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">Plans</div>
                </div>

                {/* Execution Runs */}
                <div className="text-center p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                  <PlayCircle className="w-5 h-5 text-green-600 dark:text-green-400 mx-auto mb-1" />
                  <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">
                    {session.sksWorkspace?._count?.inspectionExecutionRuns || 0}
                  </div>
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">Executions</div>
                </div>

                {/* LIR Reports */}
                <div className="text-center p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                  <FileText className="w-5 h-5 text-rose-600 dark:text-rose-400 mx-auto mb-1" />
                  <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">
                    {session.sksWorkspace?._count?.sksLirReports || 0}
                  </div>
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">Reports</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
