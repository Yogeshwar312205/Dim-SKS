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

/**
 * PATCH /api/sks/workspaces/analysis-candidates/:id/observations
 * Update observation measurements and MMR for LIR
 */
router.patch(
  '/analysis-candidates/:id/observations',
  authenticateToken,
  async (req: any, res) => {
    try {
      const { id } = req.params;
      const {
        observation1,
        observation2,
        observation3,
        observation4,
        observation5,
        mmr
      } = req.body;

      // Get candidate with spec limits
      const candidate = await prisma.engineeringAnalysisCandidate.findUnique({
        where: { id }
      });

      if (!candidate) {
        return res.status(404).json({ error: 'Candidate not found' });
      }

      // Evaluate observations against spec limits
      const observations = [
        observation1,
        observation2,
        observation3,
        observation4,
        observation5
      ].filter((obs) => obs !== null && obs !== undefined);

      let evaluationStatus = 'PENDING';

      if (observations.length > 0 && 
          candidate.specificationMin !== null && 
          candidate.specificationMax !== null) {
        
        const allInSpec = observations.every(
          (obs) => obs >= candidate.specificationMin! && obs <= candidate.specificationMax!
        );
        
        const anyOutOfSpec = observations.some(
          (obs) => obs < candidate.specificationMin! || obs > candidate.specificationMax!
        );

        if (observations.length === 5) {
          // All 5 observations present
          evaluationStatus = allInSpec ? 'OK' : 'NOT_OK';
        } else {
          // Partial observations
          evaluationStatus = anyOutOfSpec ? 'NOT_OK' : 'PARTIAL';
        }
      }

      // Update candidate
      const updated = await prisma.engineeringAnalysisCandidate.update({
        where: { id },
        data: {
          observation1: observation1 ?? null,
          observation2: observation2 ?? null,
          observation3: observation3 ?? null,
          observation4: observation4 ?? null,
          observation5: observation5 ?? null,
          mmr: mmr ?? null,
          evaluationStatus
        }
      });

      return res.json({
        success: true,
        candidate: {
          ...updated,
          location: JSON.parse(updated.location),
          metadata: updated.metadata ? JSON.parse(updated.metadata) : null
        }
      });
    } catch (error) {
      console.error('Error updating observations:', error);
      return res.status(500).json({
        error: 'Failed to update observations',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * POST /api/sks/workspaces/analysis-candidates/:id/evaluate
 * Manually trigger evaluation of observations
 */
router.post(
  '/analysis-candidates/:id/evaluate',
  authenticateToken,
  async (req: any, res) => {
    try {
      const { id } = req.params;

      const candidate = await prisma.engineeringAnalysisCandidate.findUnique({
        where: { id }
      });

      if (!candidate) {
        return res.status(404).json({ error: 'Candidate not found' });
      }

      // Collect observations
      const observations = [
        candidate.observation1,
        candidate.observation2,
        candidate.observation3,
        candidate.observation4,
        candidate.observation5
      ].filter((obs) => obs !== null && obs !== undefined) as number[];

      let evaluationStatus = 'PENDING';
      let evaluationDetails: any = {
        totalObservations: observations.length,
        inSpecCount: 0,
        outOfSpecCount: 0,
        observations: []
      };

      if (observations.length > 0 && 
          candidate.specificationMin !== null && 
          candidate.specificationMax !== null) {
        
        observations.forEach((obs) => {
          const inSpec = obs >= candidate.specificationMin! && obs <= candidate.specificationMax!;
          evaluationDetails.observations.push({
            value: obs,
            inSpec,
            deviation: inSpec ? 0 : Math.min(
              Math.abs(obs - candidate.specificationMin!),
              Math.abs(obs - candidate.specificationMax!)
            )
          });
          
          if (inSpec) {
            evaluationDetails.inSpecCount++;
          } else {
            evaluationDetails.outOfSpecCount++;
          }
        });

        if (observations.length === 5) {
          evaluationStatus = evaluationDetails.outOfSpecCount === 0 ? 'OK' : 'NOT_OK';
        } else {
          evaluationStatus = evaluationDetails.outOfSpecCount > 0 ? 'NOT_OK' : 'PARTIAL';
        }
      } else if (observations.length === 0) {
        evaluationStatus = 'PENDING';
      } else {
        // No spec limits available
        evaluationStatus = 'PENDING';
        evaluationDetails.note = 'Specification limits not available';
      }

      // Update status
      const updated = await prisma.engineeringAnalysisCandidate.update({
        where: { id },
        data: { evaluationStatus }
      });

      return res.json({
        success: true,
        evaluationStatus,
        details: evaluationDetails,
        candidate: {
          ...updated,
          location: JSON.parse(updated.location),
          metadata: updated.metadata ? JSON.parse(updated.metadata) : null
        }
      });
    } catch (error) {
      console.error('Error evaluating candidate:', error);
      return res.status(500).json({
        error: 'Failed to evaluate candidate',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * POST /api/sks/workspaces/analysis-candidates/:id/approve
 * Engineer approves inspection results for LIR
 */
router.post(
  '/analysis-candidates/:id/approve',
  authenticateToken,
  async (req: any, res) => {
    try {
      const { id } = req.params;
      const { comment } = req.body;

      // Check role - only ENGINEER or ADMIN can approve
      if (!['ENGINEER', 'ADMIN'].includes(req.user?.role)) {
        return res.status(403).json({ 
          error: 'Only engineers or administrators can approve inspection results' 
        });
      }

      const candidate = await prisma.engineeringAnalysisCandidate.findUnique({
        where: { id }
      });

      if (!candidate) {
        return res.status(404).json({ error: 'Candidate not found' });
      }

      // Check if evaluation is complete
      if (candidate.evaluationStatus === 'PENDING') {
        return res.status(400).json({ 
          error: 'Cannot approve: Observations not yet evaluated. Please enter measurement data first.' 
        });
      }

      // Update approval status
      const updated = await prisma.engineeringAnalysisCandidate.update({
        where: { id },
        data: {
          engineerApprovalStatus: 'APPROVED',
          engineerApprovedBy: req.user.id,
          engineerApprovedAt: new Date().toISOString(),
          engineerComment: comment || null
        }
      });

      return res.json({
        success: true,
        message: 'Inspection result approved successfully',
        candidate: {
          ...updated,
          location: JSON.parse(updated.location),
          metadata: updated.metadata ? JSON.parse(updated.metadata) : null,
          approver: {
            id: req.user.id,
            name: req.user.name,
            email: req.user.email
          }
        }
      });
    } catch (error) {
      console.error('Error approving candidate:', error);
      return res.status(500).json({
        error: 'Failed to approve inspection result',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * POST /api/sks/workspaces/analysis-candidates/:id/reject
 * Engineer rejects inspection results for LIR
 */
router.post(
  '/analysis-candidates/:id/reject',
  authenticateToken,
  async (req: any, res) => {
    try {
      const { id } = req.params;
      const { comment } = req.body;

      // Check role - only ENGINEER or ADMIN can reject
      if (!['ENGINEER', 'ADMIN'].includes(req.user?.role)) {
        return res.status(403).json({ 
          error: 'Only engineers or administrators can reject inspection results' 
        });
      }

      if (!comment || comment.trim() === '') {
        return res.status(400).json({ 
          error: 'Rejection reason is required. Please provide a comment explaining why this result is being rejected.' 
        });
      }

      const candidate = await prisma.engineeringAnalysisCandidate.findUnique({
        where: { id }
      });

      if (!candidate) {
        return res.status(404).json({ error: 'Candidate not found' });
      }

      // Update rejection status
      const updated = await prisma.engineeringAnalysisCandidate.update({
        where: { id },
        data: {
          engineerApprovalStatus: 'REJECTED',
          engineerApprovedBy: req.user.id,
          engineerApprovedAt: new Date().toISOString(),
          engineerComment: comment.trim()
        }
      });

      return res.json({
        success: true,
        message: 'Inspection result rejected',
        candidate: {
          ...updated,
          location: JSON.parse(updated.location),
          metadata: updated.metadata ? JSON.parse(updated.metadata) : null,
          approver: {
            id: req.user.id,
            name: req.user.name,
            email: req.user.email
          }
        }
      });
    } catch (error) {
      console.error('Error rejecting candidate:', error);
      return res.status(500).json({
        error: 'Failed to reject inspection result',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

export default router;
