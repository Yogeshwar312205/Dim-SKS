import { Router } from 'express';
import { 
  getSksInspectionSessions,
  getSksInspectionSessionSummary 
} from '../controllers/sksInspectionSessionsController';
import { authenticateToken } from '../middleware/authMiddleware';

const router = Router();

// All routes require authentication
router.use(authenticateToken);

/**
 * GET /api/sks-inspection-sessions
 * List all SKS inspection sessions for the authenticated user
 */
router.get('/', getSksInspectionSessions);

/**
 * GET /api/sks-inspection-sessions/:sessionId/summary
 * Get detailed summary for a specific SKS inspection session
 */
router.get('/:sessionId/summary', getSksInspectionSessionSummary);

export default router;
