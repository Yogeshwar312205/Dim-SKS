import { Router } from 'express';
import { authenticateToken as authMiddleware } from '../middleware/authMiddleware';
import {
  startInspectionRun,
  listInspectionRuns,
  getInspectionRun,
  recordObservation,
  submitInspectionRun,
  correctObservation
} from '../controllers/inspectionExecutionController';

const router = Router();

router.post('/workspaces/:workspaceId/inspection-execution', authMiddleware, startInspectionRun);
router.get('/workspaces/:workspaceId/inspection-execution', authMiddleware, listInspectionRuns);
router.get('/workspaces/:workspaceId/inspection-execution/:runId', authMiddleware, getInspectionRun);
router.post('/workspaces/:workspaceId/inspection-execution/:runId/observations', authMiddleware, recordObservation);
router.post('/workspaces/:workspaceId/inspection-execution/:runId/submit', authMiddleware, submitInspectionRun);
router.post('/workspaces/:workspaceId/inspection-execution/:runId/observations/:observationId/correct', authMiddleware, correctObservation);

export default router;
