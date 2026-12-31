/**
 * SKS Manual Annotations API
 * 
 * Endpoints for creating, updating, and deleting manual annotations
 * in the Engineering Analysis drawing workspace.
 */

import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateToken } from '../middleware/authMiddleware';

const router = Router();
const prisma = new PrismaClient();

/**
 * POST /api/sks/workspaces/analysis-runs/:runId/candidates
 * Create a new manual annotation candidate
 */
router.post(
  '/analysis-runs/:runId/candidates',
  authenticateToken,
  async (req: any, res) => {
    try {
      const { runId } = req.params;
      const {
        pageNumber,
        normX,
        normY,
        leaderStartX,
        leaderStartY,
        originalText = 'Manual Entry',
        parameterName = 'unknown',
        value = null,
        unit = null,
        viewReference = null
      } = req.body;

      // Validate run exists
      const run = await prisma.engineeringAnalysisRun.findUnique({
        where: { id: runId },
        include: { candidates: { where: { isDeleted: false } } }
      });

      if (!run) {
        return res.status(404).json({ error: 'Analysis run not found' });
      }

      // Calculate next candidate index
      const maxIndex = run.candidates.reduce(
        (max, c) => Math.max(max, c.candidateIndex),
        0
      );
      const nextIndex = maxIndex + 1;

      // Create manual candidate
      const candidate = await prisma.engineeringAnalysisCandidate.create({
        data: {
          analysisRunId: runId,
          candidateIndex: nextIndex,
          originalDimensionText: originalText,
          normalizedParameterName: parameterName,
          value,
          unit,
          pageNumber,
          viewReference,
          viewReferenceSource: 'MANUAL',
          location: JSON.stringify({
            normX: leaderStartX,
            normY: leaderStartY,
            bbox: {
              x0: leaderStartX - 0.01,
              y0: leaderStartY - 0.01,
              x1: leaderStartX + 0.01,
              y1: leaderStartY + 0.01
            }
          }),
          source: 'MANUAL',
          sourceType: 'MANUAL',
          confidence: 1.0, // Manual entries are 100% confident
          explanation: `Manually added by ${req.user?.name}`,
          annotationX: normX,
          annotationY: normY,
          leaderX: leaderStartX,
          leaderY: leaderStartY,
          metadata: JSON.stringify({
            createdByName: req.user?.name,
            createdByEmail: req.user?.email
          })
        }
      });

      return res.status(201).json({
        success: true,
        candidate: {
          ...candidate,
          location: JSON.parse(candidate.location),
          metadata: candidate.metadata ? JSON.parse(candidate.metadata) : null
        }
      });
    } catch (error) {
      console.error('Error creating manual candidate:', error);
      return res.status(500).json({
        error: 'Failed to create manual annotation',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * PATCH /api/sks/workspaces/analysis-candidates/:id/position
 * Update annotation position on canvas
 */
router.patch(
  '/analysis-candidates/:id/position',
  authenticateToken,
  async (req: any, res) => {
    try {
      const { id } = req.params;
      const { normX, normY, leaderX, leaderY } = req.body;

      // Validate inputs
      if (
        typeof normX !== 'number' || normX < 0 || normX > 1 ||
        typeof normY !== 'number' || normY < 0 || normY > 1
      ) {
        return res.status(400).json({
          error: 'Invalid position coordinates. Must be between 0 and 1.'
        });
      }

      // Update position
      const candidate = await prisma.engineeringAnalysisCandidate.update({
        where: { id },
        data: {
          annotationX: normX,
          annotationY: normY,
          leaderX: leaderX || null,
          leaderY: leaderY || null
        }
      });

      return res.json({
        success: true,
        candidate: {
          ...candidate,
          location: JSON.parse(candidate.location),
          metadata: candidate.metadata ? JSON.parse(candidate.metadata) : null
        }
      });
    } catch (error) {
      console.error('Error updating candidate position:', error);
      return res.status(500).json({
        error: 'Failed to update position',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * PATCH /api/sks/workspaces/analysis-candidates/:id
 * Update candidate data (dimension text, parameter, value, unit)
 */
router.patch(
  '/analysis-candidates/:id',
  authenticateToken,
  async (req: any, res) => {
    try {
      const { id } = req.params;
      const {
        originalDimensionText,
        normalizedParameterName,
        value,
        unit,
        viewReference
      } = req.body;

      const updateData: any = {};
      
      if (originalDimensionText !== undefined) {
        updateData.originalDimensionText = originalDimensionText;
      }
      if (normalizedParameterName !== undefined) {
        updateData.normalizedParameterName = normalizedParameterName;
      }
      if (value !== undefined) {
        updateData.value = value;
      }
      if (unit !== undefined) {
        updateData.unit = unit;
      }
      if (viewReference !== undefined) {
        updateData.viewReference = viewReference;
      }

      const candidate = await prisma.engineeringAnalysisCandidate.update({
        where: { id },
        data: updateData
      });

      return res.json({
        success: true,
        candidate: {
          ...candidate,
          location: JSON.parse(candidate.location),
          metadata: candidate.metadata ? JSON.parse(candidate.metadata) : null
        }
      });
    } catch (error) {
      console.error('Error updating candidate:', error);
      return res.status(500).json({
        error: 'Failed to update candidate',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * DELETE /api/sks/workspaces/analysis-candidates/:id
 * Soft delete a candidate (preserves audit trail)
 */
router.delete(
  '/analysis-candidates/:id',
  authenticateToken,
  async (req: any, res) => {
    try {
      const { id } = req.params;

      // Soft delete (preserve audit trail)
      const candidate = await prisma.engineeringAnalysisCandidate.update({
        where: { id },
        data: {
          isDeleted: true,
          deletedAt: new Date(),
          deletedById: req.user?.id
        }
      });

      return res.json({
        success: true,
        message: 'Candidate deleted successfully',
        candidateId: candidate.id
      });
    } catch (error) {
      console.error('Error deleting candidate:', error);
      return res.status(500).json({
        error: 'Failed to delete candidate',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * POST /api/sks/workspaces/analysis-candidates/:id/restore
 * Restore a soft-deleted candidate
 */
router.post(
  '/analysis-candidates/:id/restore',
  authenticateToken,
  async (req: any, res) => {
    try {
      const { id } = req.params;

      const candidate = await prisma.engineeringAnalysisCandidate.update({
        where: { id },
        data: {
          isDeleted: false,
          deletedAt: null,
          deletedById: null
        }
      });

      return res.json({
        success: true,
        message: 'Candidate restored successfully',
        candidate: {
          ...candidate,
          location: JSON.parse(candidate.location),
          metadata: candidate.metadata ? JSON.parse(candidate.metadata) : null
        }
      });
    } catch (error) {
      console.error('Error restoring candidate:', error);
      return res.status(500).json({
        error: 'Failed to restore candidate',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

export default router;
