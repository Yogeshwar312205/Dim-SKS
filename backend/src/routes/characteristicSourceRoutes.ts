/**
 * Phase 3C: Characteristic Source Routes
 * Routes for managing characteristic source documents
 */

import { Router } from 'express';
import {
  listCharacteristicSources,
  createCharacteristicSource,
  getCharacteristicSource,
  deleteCharacteristicSource
} from '../controllers/characteristicSourceController';
import { authenticateToken } from '../middleware/authMiddleware';

const router = Router();

// All routes require authentication
router.use(authenticateToken);

// Source CRUD operations
router.get('/workspaces/:workspaceId/sources', listCharacteristicSources);
router.post('/workspaces/:workspaceId/sources', createCharacteristicSource);
router.get('/workspaces/:workspaceId/sources/:sourceId', getCharacteristicSource);
router.delete('/workspaces/:workspaceId/sources/:sourceId', deleteCharacteristicSource);

export default router;
