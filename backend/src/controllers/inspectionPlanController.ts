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

function canManagePlans(role: string): boolean {
  return role === 'ADMIN' || role === 'ENGINEER';
}

function canApprovePlans(role: string): boolean {
  return role === 'ADMIN' || role === 'ENGINEER';
}

// POST /api/sks/workspaces/:workspaceId/inspection-plans
export async function createInspectionPlan(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    if (!actor) return res.status(401).json({ error: 'Authentication required' });
    
    const { workspaceId } = req.params;
    const { planNumber, title, description, items } = req.body;

    const workspace = await prisma.sksWorkspace.findUnique({
      where: { id: workspaceId },
      include: { inspectionSession: { include: { createdBy: true, collaborators: { select: { userId: true } } } } }
    });

    if (!workspace) return res.status(404).json({ error: 'Workspace not found' });
    if (!canAccessSksSession(actor, workspace.inspectionSession)) return res.status(403).json({ error: 'Access denied' });
    if (!canManagePlans(actor.role)) return res.status(403).json({ error: 'Only ENGINEER/ADMIN can create plans' });

    const plan = await prisma.inspectionPlan.create({
      data: {
        sksWorkspaceId: workspaceId,
        inspectionSessionId: workspace.inspectionSessionId,
        planNumber,
        title,
        description,
        status: 'DRAFT',
        createdById: actor.id
      },
      include: { createdBy: { select: { id: true, name: true } } }
    });

    return res.status(201).json({ plan });
  } catch (error: any) {
    console.error('Create inspection plan error:', error);
    return res.status(500).json({ error: 'Failed to create inspection plan' });
  }
}

// GET /api/sks/workspaces/:workspaceId/inspection-plans
export async function listInspectionPlans(req: AuthRequest, res: Response) {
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
    
    // INSPECTOR can only see APPROVED plans
    if (actor.role === 'INSPECTOR') where.status = 'APPROVED';

    const plans = await prisma.inspectionPlan.findMany({
      where,
      include: {
        createdBy: { select: { id: true, name: true } },
        _count: { select: { items: true, reviews: true } }
      },
      orderBy: [{ planNumber: 'asc' }, { revision: 'desc' }]
    });

    return res.json({ plans });
  } catch (error: any) {
    console.error('List inspection plans error:', error);
    return res.status(500).json({ error: 'Failed to list plans' });
  }
}

// GET /api/sks/workspaces/:workspaceId/inspection-plans/:id
export async function getInspectionPlan(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    if (!actor) return res.status(401).json({ error: 'Authentication required' });
    
    const { workspaceId, id } = req.params;

    const plan = await prisma.inspectionPlan.findFirst({
      where: { id, sksWorkspaceId: workspaceId },
      include: {
        createdBy: { select: { id: true, name: true } },
        items: {
          include: {
            characteristic: { select: { id: true, description: true } },
            mapping: { select: { id: true, mappingType: true } }
          },
          orderBy: { sequence: 'asc' }
        },
        reviews: {
          include: { reviewer: { select: { id: true, name: true } } },
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!plan) return res.status(404).json({ error: 'Plan not found' });

    const workspace = await prisma.sksWorkspace.findUnique({
      where: { id: workspaceId },
      include: { inspectionSession: { include: { createdBy: true, collaborators: { select: { userId: true } } } } }
    });

    if (!workspace || !canAccessSksSession(actor, workspace.inspectionSession)) return res.status(403).json({ error: 'Access denied' });
    if (actor.role === 'INSPECTOR' && plan.status !== 'APPROVED') return res.status(403).json({ error: 'INSPECTOR can only view approved plans' });

    return res.json({ plan });
  } catch (error: any) {
    console.error('Get inspection plan error:', error);
    return res.status(500).json({ error: 'Failed to get plan' });
  }
}

// POST /api/sks/workspaces/:workspaceId/inspection-plans/:id/items
export async function addPlanItem(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    if (!actor) return res.status(401).json({ error: 'Authentication required' });
    
    const { workspaceId, id } = req.params;
    const { characteristicId, mappingId, characteristicNumber, characteristicName, drawingReference, 
            nomenclatureReference, lirReference, specification, upperTolerance, lowerTolerance, unit,
            measurementMethod, instrumentRequirement, inspectionType, acceptanceCriteria, sampleSize, remarks } = req.body;

    // Validate required fields
    if (!characteristicName) {
      return res.status(400).json({ error: 'Characteristic name is required' });
    }
    if (!measurementMethod) {
      return res.status(400).json({ error: 'Measurement method is required' });
    }
    if (!inspectionType) {
      return res.status(400).json({ error: 'Inspection type is required' });
    }
    if (!acceptanceCriteria) {
      return res.status(400).json({ error: 'Acceptance criteria is required' });
    }

    const plan = await prisma.inspectionPlan.findFirst({
      where: { id, sksWorkspaceId: workspaceId }
    });

    if (!plan) return res.status(404).json({ error: 'Plan not found' });
    if (plan.status !== 'DRAFT') return res.status(409).json({ error: 'Can only modify DRAFT plans' });
    if (!canManagePlans(actor.role)) return res.status(403).json({ error: 'Access denied' });

    const maxSeq = await prisma.inspectionPlanItem.findFirst({
      where: { planId: id },
      orderBy: { sequence: 'desc' },
      select: { sequence: true }
    });

    const item = await prisma.inspectionPlanItem.create({
      data: {
        planId: id,
        sequence: (maxSeq?.sequence || 0) + 1,
        characteristicId: characteristicId || undefined,
        mappingId: mappingId || undefined,
        characteristicNumber: characteristicNumber || undefined,
        characteristicName,
        drawingReference: drawingReference || undefined,
        nomenclatureReference: nomenclatureReference || undefined,
        lirReference: lirReference || undefined,
        specification: specification || undefined,
        upperTolerance: upperTolerance !== undefined && upperTolerance !== null ? upperTolerance : undefined,
        lowerTolerance: lowerTolerance !== undefined && lowerTolerance !== null ? lowerTolerance : undefined,
        unit: unit || undefined,
        measurementMethod,
        instrumentRequirement: instrumentRequirement || undefined,
        inspectionType,
        acceptanceCriteria,
        sampleSize: sampleSize || 1,
        remarks: remarks || undefined
      }
    });

    return res.status(201).json({ item });
  } catch (error: any) {
    console.error('Add plan item error:', error);
    return res.status(500).json({ 
      error: 'Failed to add item',
      details: error.message,
      code: error.code 
    });
  }
}

// DELETE /api/sks/workspaces/:workspaceId/inspection-plans/:id/items/:itemId
export async function deletePlanItem(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    if (!actor) return res.status(401).json({ error: 'Authentication required' });
    
    const { workspaceId, id, itemId } = req.params;

    const plan = await prisma.inspectionPlan.findFirst({
      where: { id, sksWorkspaceId: workspaceId }
    });

    if (!plan) return res.status(404).json({ error: 'Plan not found' });
    if (plan.status !== 'DRAFT') return res.status(409).json({ error: 'Can only modify DRAFT plans' });
    if (!canManagePlans(actor.role)) return res.status(403).json({ error: 'Access denied' });

    await prisma.inspectionPlanItem.delete({
      where: { id: itemId, planId: id }
    });

    return res.json({ message: 'Item deleted' });
  } catch (error: any) {
    console.error('Delete plan item error:', error);
    return res.status(500).json({ error: 'Failed to delete item' });
  }
}

// POST /api/sks/workspaces/:workspaceId/inspection-plans/:id/reviews
export async function reviewInspectionPlan(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    if (!actor) return res.status(401).json({ error: 'Authentication required' });
    
    const { workspaceId, id } = req.params;
    const { action, comment } = req.body;

    if (!['APPROVE', 'REJECT', 'REQUEST_CHANGES'].includes(action)) {
      return res.status(400).json({ error: 'Invalid action' });
    }

    const plan = await prisma.inspectionPlan.findFirst({
      where: { id, sksWorkspaceId: workspaceId }
    });

    if (!plan) return res.status(404).json({ error: 'Plan not found' });
    if (!canApprovePlans(actor.role)) return res.status(403).json({ error: 'Only ENGINEER/ADMIN can review' });

    const statusMap: any = {
      APPROVE: 'APPROVED',
      REJECT: 'REJECTED',
      REQUEST_CHANGES: 'DRAFT'
    };

    const newStatus = statusMap[action];

    await prisma.$transaction(async (tx) => {
      await tx.inspectionPlanReview.create({
        data: {
          planId: id,
          reviewerId: actor.id,
          action,
          comment,
          previousStatus: plan.status,
          newStatus
        }
      });

      await tx.inspectionPlan.update({
        where: { id },
        data: {
          status: newStatus,
          ...(action === 'APPROVE' ? { approvedAt: new Date(), approvedById: actor.id } : {})
        }
      });
    });

    const updated = await prisma.inspectionPlan.findUnique({
      where: { id },
      include: {
        reviews: {
          include: { reviewer: { select: { id: true, name: true } } },
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    return res.json({ plan: updated });
  } catch (error: any) {
    console.error('Review inspection plan error:', error);
    return res.status(500).json({ error: 'Failed to review plan' });
  }
}
