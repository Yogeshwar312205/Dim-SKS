import { Router } from 'express';
import { getSksSessionHistory, getSksWorkspaceHistory } from '../controllers/sksHistoryController';
import { authenticateToken } from '../middleware/authMiddleware';

const router = Router();

/**
 * @route GET /api/sks/history/session/:sessionId
 * @desc Get comprehensive history timeline for a specific SKS inspection session
 * @access Private
 */
router.get('/session/:sessionId', authenticateToken, getSksSessionHistory);

/**
 * @route GET /api/sks/history/workspace/:workspaceId
 * @desc Get comprehensive history timeline for all sessions in an SKS workspace
 * @access Private
 */
router.get('/workspace/:workspaceId', authenticateToken, getSksWorkspaceHistory);

export default router;
