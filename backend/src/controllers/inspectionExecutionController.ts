import { Response } from 'express';
import { AuthRequest, AuthUser } from '../middleware/authMiddleware';
import { PrismaClient } from '@prisma/client';
import { canAccessSksSession } from '../services/sksWorkspaceAccess';

const prisma = new PrismaClient();

async function getActor(reqUser?: AuthUser) {
  if (!reqUser?.id) return null;
  return prisma.user.findUnique({
    where: { id: reqUser.id },
    select: { id: true, role: true }
  });
}

function evaluateObservation(
  actualNumeric: number | null,
  specification: string | null,
  upperTolerance: number | null,
  lowerTolerance: number | null,
  acceptanceCriteria: string
): { status: string; reason: string } {
  if (actualNumeric === null || actualNumeric === undefined) {
    return { status: 'PENDING', reason: 'No measurement recorded' };
  }

  if (!specification || upperTolerance === null || lowerTolerance === null) {
    return { status: 'UNRESOLVED_CRITERIA', reason: 'Missing specification or tolerance' };
  }

  try {
    const nominal = parseFloat(specification);
    if (isNaN(nominal)) {
      return { status: 'UNRESOLVED_CRITERIA', reason: 'Invalid nominal value' };
    }

    const upperLimit = nominal + upperTolerance;
    const lowerLimit = nominal + lowerTolerance;

    if (actualNumeric >= lowerLimit && actualNumeric <= upperLimit) {
      return { status: 'PASS', reason: `Within tolerance: ${lowerLimit} to ${upperLimit}` };
    } else {
      return { status: 'FAIL', reason: `Out of tolerance: ${lowerLimit} to ${upperLimit}, actual: ${actualNumeric}` };
    }
  } catch (error) {
    return { status: 'UNRESOLVED_CRITERIA', reason: 'Evaluation error' };
  }
}

// POST /api/sks/workspaces/:workspaceId/inspection-execution
export async function startInspectionRun(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    if (!actor) return res.status(401).json({ error: 'Authentication required' });
    
    const { workspaceId } = req.params;
    const { planId, runNumber, remarks } = req.body;

    const workspace = await prisma.sksWorkspace.findUnique({
      where: { id: workspaceId },
      include: { inspectionSession: { include: { createdBy: true, collaborators: { select: { userId: true } } } } }
    });

    if (!workspace) return res.status(404).json({ error: 'Workspace not found' });
    if (!canAccessSksSession(actor, workspace.inspectionSession)) return res.status(403).json({ error: 'Access denied' });

    const plan = await prisma.inspectionPlan.findFirst({
      where: { id: planId, sksWorkspaceId: workspaceId, status: 'APPROVED' }
    });

    if (!plan) return res.status(404).json({ error: 'Approved plan not found' });

    const run = await prisma.inspectionExecutionRun.create({
      data: {
        sksWorkspaceId: workspaceId,
        inspectionSessionId: workspace.inspectionSessionId,
        planId,
        runNumber,
        status: 'IN_PROGRESS',
        inspectorId: actor.id,
        remarks
      },
      include: {
        plan: { include: { items: true } },
        inspector: { select: { id: true, name: true } }
      }
    });

    return res.status(201).json({ run });
  } catch (error: any) {
    console.error('Start inspection run error:', error);
    return res.status(500).json({ error: 'Failed to start run' });
  }
}

// GET /api/sks/workspaces/:workspaceId/inspection-execution
export async function listInspectionRuns(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    if (!actor) return res.status(401).json({ error: 'Authentication required' });
    
    const { workspaceId } = req.params;
    const { status } = req.query;

    const workspace = await prisma.sksWorkspace.findUnique({
      where: { id: workspaceId },
      include: { inspectionSession: { include: { createdBy: true, collaborators: { select: { userId: true } } } } }
    });

    if (!workspace) return res.status(404).json({ error: 'Workspace not found' });
    if (!canAccessSksSession(actor, workspace.inspectionSession)) return res.status(403).json({ error: 'Access denied' });

    const where: any = { sksWorkspaceId: workspaceId };
    if (status) where.status = status;

    const runs = await prisma.inspectionExecutionRun.findMany({
      where,
      include: {
        plan: { select: { planNumber: true, revision: true, title: true } },
        inspector: { select: { id: true, name: true } },
        _count: { select: { observations: true } }
      },
      orderBy: { startedAt: 'desc' }
    });

    return res.json({ runs });
  } catch (error: any) {
    console.error('List inspection runs error:', error);
    return res.status(500).json({ error: 'Failed to list runs' });
  }
}

// GET /api/sks/workspaces/:workspaceId/inspection-execution/:runId
export async function getInspectionRun(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    if (!actor) return res.status(401).json({ error: 'Authentication required' });
    
    const { workspaceId, runId } = req.params;

    const run = await prisma.inspectionExecutionRun.findFirst({
      where: { id: runId, sksWorkspaceId: workspaceId },
      include: {
        plan: { include: { items: { orderBy: { sequence: 'asc' } } } },
        inspector: { select: { id: true, name: true } },
        observations: {
          include: {
            planItem: true,
            inspector: { select: { id: true, name: true } },
            corrections: {
              include: { correctedBy: { select: { id: true, name: true } } },
              orderBy: { correctedAt: 'asc' }
            }
          }
        }
      }
    });

    if (!run) return res.status(404).json({ error: 'Run not found' });

    const workspace = await prisma.sksWorkspace.findUnique({
      where: { id: workspaceId },
      include: { inspectionSession: { include: { createdBy: true, collaborators: { select: { userId: true } } } } }
    });

    if (!workspace || !canAccessSksSession(actor, workspace.inspectionSession)) return res.status(403).json({ error: 'Access denied' });

    return res.json({ run });
  } catch (error: any) {
    console.error('Get inspection run error:', error);
    return res.status(500).json({ error: 'Failed to get run' });
  }
}

// POST /api/sks/workspaces/:workspaceId/inspection-execution/:runId/observations
export async function recordObservation(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    if (!actor) return res.status(401).json({ error: 'Authentication required' });
    
    const { workspaceId, runId } = req.params;
    const { planItemId, sampleIndex, actualValue, unit, remarks, evidenceMetadata } = req.body;

    const run = await prisma.inspectionExecutionRun.findFirst({
      where: { id: runId, sksWorkspaceId: workspaceId },
      include: { plan: { include: { items: true } } }
    });

    if (!run) return res.status(404).json({ error: 'Run not found' });
    if (run.status === 'COMPLETED') return res.status(409).json({ error: 'Run is completed' });

    const planItem = run.plan.items.find(i => i.id === planItemId);
    if (!planItem) return res.status(404).json({ error: 'Plan item not found' });

    const actualNumeric = actualValue ? parseFloat(actualValue) : null;
    const evaluation = evaluateObservation(
      actualNumeric,
      planItem.specification,
      planItem.upperTolerance,
      planItem.lowerTolerance,
      planItem.acceptanceCriteria
    );

    const observation = await prisma.inspectionObservation.upsert({
      where: {
        executionRunId_planItemId_sampleIndex: {
          executionRunId: runId,
          planItemId,
          sampleIndex: sampleIndex || 1
        }
      },
      create: {
        executionRunId: runId,
        planItemId,
        sampleIndex: sampleIndex || 1,
        actualValue,
        actualNumeric,
        unit: unit || planItem.unit,
        evaluationStatus: evaluation.status,
        evaluationReason: evaluation.reason,
        remarks,
        evidenceMetadata,
        inspectorId: actor.id
      },
      update: {
        actualValue,
        actualNumeric,
        unit: unit || planItem.unit,
        evaluationStatus: evaluation.status,
        evaluationReason: evaluation.reason,
        remarks,
        evidenceMetadata
      },
      include: {
        planItem: true,
        inspector: { select: { id: true, name: true } }
      }
    });

    return res.json({ observation });
  } catch (error: any) {
    console.error('Record observation error:', error);
    return res.status(500).json({ error: 'Failed to record observation' });
  }
}

// POST /api/sks/workspaces/:workspaceId/inspection-execution/:runId/submit
export async function submitInspectionRun(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    if (!actor) return res.status(401).json({ error: 'Authentication required' });
    
    const { workspaceId, runId } = req.params;

    const run = await prisma.inspectionExecutionRun.findFirst({
      where: { id: runId, sksWorkspaceId: workspaceId }
    });

    if (!run) return res.status(404).json({ error: 'Run not found' });
    if (run.status === 'COMPLETED' || run.status === 'SUBMITTED') {
      return res.status(409).json({ error: 'Run already submitted' });
    }

    const updated = await prisma.inspectionExecutionRun.update({
      where: { id: runId },
      data: {
        status: 'SUBMITTED',
        submittedAt: new Date()
      }
    });

    return res.json({ run: updated });
  } catch (error: any) {
    console.error('Submit inspection run error:', error);
    return res.status(500).json({ error: 'Failed to submit run' });
  }
}

// POST /api/sks/workspaces/:workspaceId/inspection-execution/:runId/observations/:observationId/correct
export async function correctObservation(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    if (!actor) return res.status(401).json({ error: 'Authentication required' });
    
    if (actor.role !== 'ADMIN' && actor.role !== 'ENGINEER') {
      return res.status(403).json({ error: 'Only ENGINEER/ADMIN can correct observations' });
    }

    const { workspaceId, runId, observationId } = req.params;
    const { correctedValue, correctionReason } = req.body;

    if (!correctionReason || correctionReason.trim().length < 10) {
      return res.status(400).json({ error: 'Correction reason required (min 10 characters)' });
    }

    const observation = await prisma.inspectionObservation.findFirst({
      where: { id: observationId, executionRunId: runId },
      include: { planItem: true }
    });

    if (!observation) return res.status(404).json({ error: 'Observation not found' });

    const correctedNumeric = correctedValue ? parseFloat(correctedValue) : null;
    const evaluation = evaluateObservation(
      correctedNumeric,
      observation.planItem.specification,
      observation.planItem.upperTolerance,
      observation.planItem.lowerTolerance,
      observation.planItem.acceptanceCriteria
    );

    await prisma.$transaction(async (tx) => {
      await tx.inspectionObservationCorrection.create({
        data: {
          observationId,
          previousValue: observation.actualValue,
          correctedValue,
          previousNumeric: observation.actualNumeric,
          correctedNumeric,
          previousStatus: observation.evaluationStatus,
          correctedStatus: evaluation.status,
          correctionReason,
          correctedById: actor.id
        }
      });

      await tx.inspectionObservation.update({
        where: { id: observationId },
        data: {
          actualValue: correctedValue,
          actualNumeric: correctedNumeric,
          evaluationStatus: evaluation.status,
          evaluationReason: evaluation.reason
        }
      });
    });

    const updated = await prisma.inspectionObservation.findUnique({
      where: { id: observationId },
      include: {
        corrections: {
          include: { correctedBy: { select: { id: true, name: true } } },
          orderBy: { correctedAt: 'asc' }
        }
      }
    });

    return res.json({ observation: updated });
  } catch (error: any) {
    console.error('Correct observation error:', error);
    return res.status(500).json({ error: 'Failed to correct observation' });
  }
}
