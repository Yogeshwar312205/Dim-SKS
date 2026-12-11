/**
 * Phase 3C: Characteristic Mapping Routes
 * Routes for managing characteristic mappings and reviews
 */

import { Router } from 'express';
import {
  listCharacteristicMappings,
  createCharacteristicMapping,
  getCharacteristicMapping,
  updateCharacteristicMapping,
  deleteCharacteristicMapping,
  createMappingReview,
  listMappingReviews
} from '../controllers/characteristicMappingController';
import { authenticateToken } from '../middleware/authMiddleware';

const router = Router();

// All routes require authentication
router.use(authenticateToken);

// Mapping CRUD operations
router.get('/workspaces/:workspaceId/mappings', listCharacteristicMappings);
router.post('/workspaces/:workspaceId/mappings', createCharacteristicMapping);
router.get('/workspaces/:workspaceId/mappings/:id', getCharacteristicMapping);
router.put('/workspaces/:workspaceId/mappings/:id', updateCharacteristicMapping);
router.delete('/workspaces/:workspaceId/mappings/:id', deleteCharacteristicMapping);

// Mapping review operations
router.post('/workspaces/:workspaceId/mappings/:id/reviews', createMappingReview);
router.get('/workspaces/:workspaceId/mappings/:id/reviews', listMappingReviews);

export default router;
