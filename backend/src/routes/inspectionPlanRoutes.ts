import { Router } from 'express';
import { authenticateToken as authMiddleware } from '../middleware/authMiddleware';
import {
  createInspectionPlan,
  listInspectionPlans,
  getInspectionPlan,
  addPlanItem,
  deletePlanItem,
  reviewInspectionPlan
} from '../controllers/inspectionPlanController';

const router = Router();

router.post('/workspaces/:workspaceId/inspection-plans', authMiddleware, createInspectionPlan);
router.get('/workspaces/:workspaceId/inspection-plans', authMiddleware, listInspectionPlans);
router.get('/workspaces/:workspaceId/inspection-plans/:id', authMiddleware, getInspectionPlan);
router.post('/workspaces/:workspaceId/inspection-plans/:id/items', authMiddleware, addPlanItem);
router.delete('/workspaces/:workspaceId/inspection-plans/:id/items/:itemId', authMiddleware, deletePlanItem);
router.post('/workspaces/:workspaceId/inspection-plans/:id/reviews', authMiddleware, reviewInspectionPlan);

export default router;
