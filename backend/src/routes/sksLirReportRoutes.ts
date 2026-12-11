import { Router } from 'express';
import { authenticateToken as authMiddleware } from '../middleware/authMiddleware';
import {
  listSksLirReports,
  getSksLirReport,
  createSksLirReport,
  downloadSksLirReport,
  getTemplateConfiguration
} from '../controllers/sksLirReportController';

const router = Router();

router.get('/workspaces/:workspaceId/lir-reports', authMiddleware, listSksLirReports);
router.get('/workspaces/:workspaceId/lir-reports/:reportId', authMiddleware, getSksLirReport);
router.post('/workspaces/:workspaceId/lir-reports', authMiddleware, createSksLirReport);
router.get('/workspaces/:workspaceId/lir-reports/:reportId/download', authMiddleware, downloadSksLirReport);
router.get('/template-config', authMiddleware, getTemplateConfiguration);

export default router;
