import { Router } from 'express';
import {
  createSksWorkspace,
  getSksWorkspaceBySession,
  registerExistingSksWorkspace
} from '../controllers/sksWorkspaceController';
import {
  createEngineeringAnalysisRun,
  getEngineeringAnalysisRun,
  listEngineeringAnalysisRuns,
  reviewEngineeringAnalysisCandidate,
  exportEngineeringAnalysisRun
} from '../controllers/sksEngineeringAnalysisController';
import { authenticateToken } from '../middleware/authMiddleware';

const router = Router();

router.use(authenticateToken);
router.post('/', createSksWorkspace);
router.post('/register', registerExistingSksWorkspace);
router.get('/session/:inspectionSessionId', getSksWorkspaceBySession);
router.get(
  '/session/:inspectionSessionId/analysis-runs',
  listEngineeringAnalysisRuns
);
router.post(
  '/session/:inspectionSessionId/analysis-runs',
  createEngineeringAnalysisRun
);
router.get('/analysis-runs/:runId', getEngineeringAnalysisRun);
router.get('/analysis-runs/:runId/export', exportEngineeringAnalysisRun);
router.post(
  '/analysis-candidates/:candidateId/reviews',
  reviewEngineeringAnalysisCandidate
);

export default router;
