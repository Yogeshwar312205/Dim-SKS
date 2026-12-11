/**
 * Phase 3C: Characteristic Routes
 * Routes for managing characteristics (drawing, nomenclature, LIR)
 */

import { Router } from 'express';
import {
  listCharacteristics,
  createCharacteristic,
  getCharacteristic,
  updateCharacteristic,
  deleteCharacteristic
} from '../controllers/characteristicController';
import { authenticateToken } from '../middleware/authMiddleware';

const router = Router();

// All routes require authentication
router.use(authenticateToken);

// Characteristic CRUD operations
router.get('/workspaces/:workspaceId/characteristics', listCharacteristics);
router.post('/workspaces/:workspaceId/characteristics', createCharacteristic);
router.get('/workspaces/:workspaceId/characteristics/:id', getCharacteristic);
router.put('/workspaces/:workspaceId/characteristics/:id', updateCharacteristic);
router.delete('/workspaces/:workspaceId/characteristics/:id', deleteCharacteristic);

export default router;
