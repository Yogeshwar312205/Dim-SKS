import { Prisma, PrismaClient } from '@prisma/client';
import { Response } from 'express';
import { AuthRequest, AuthUser } from '../middleware/authMiddleware';
import {
  canAccessSksSession,
  canCreateSksWorkspace,
  canRegisterSksSession
} from '../services/sksWorkspaceAccess';

const prisma = new PrismaClient();

class SksWorkspaceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = 'SksWorkspaceError';
  }
}

async function getActor(reqUser?: AuthUser) {
  if (!reqUser?.id) {
    throw new SksWorkspaceError('Authentication is required.', 401);
  }

  const actor = await prisma.user.findUnique({
    where: { id: reqUser.id },
    select: { id: true, role: true }
  });
  if (!actor) {
    throw new SksWorkspaceError('Authenticated user is no longer available.', 401);
  }
  return actor;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function sendError(res: Response, error: unknown, operation: string) {
  if (error instanceof SksWorkspaceError) {
    return res.status(error.statusCode).json({ error: error.message });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2021') {
      return res.status(503).json({
        error: 'The SKS workspace database migration has not been applied.'
      });
    }
    if (error.code === 'P2002') {
      return res.status(409).json({
        error: 'This inspection session is already registered as an SKS workspace.'
      });
    }
  }

  console.error(`${operation}:`, error);
  return res.status(500).json({ error: 'Unable to complete the SKS workspace request.' });
}

export async function createSksWorkspace(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    if (!canCreateSksWorkspace(actor.role)) {
      return res.status(403).json({
        error: 'Your role cannot create an SKS inspection workspace.'
      });
    }

    const { drawingId, name, partNumber, partName, revision, batchNumber } = req.body;
    if (
      !isNonEmptyString(drawingId) ||
      !isNonEmptyString(name) ||
      !isNonEmptyString(partNumber) ||
      !isNonEmptyString(partName) ||
      !isNonEmptyString(batchNumber)
    ) {
      return res.status(400).json({
        error: 'Drawing ID, workspace name, part number, part name, and batch number are required.'
      });
    }
    if (revision !== undefined && revision !== null && typeof revision !== 'string') {
      return res.status(400).json({ error: 'revision must be a string.' });
    }

    const workspace = await prisma.$transaction(async (transaction) => {
      const drawing = await transaction.drawing.findUnique({
        where: { id: drawingId.trim() }
      });
      if (!drawing) {
        throw new SksWorkspaceError('Associated engineering drawing was not found.', 404);
      }

      const session = await transaction.inspectionSession.create({
        data: {
          drawingId: drawing.id,
          name: name.trim(),
          partNumber: partNumber.trim(),
          partName: partName.trim(),
          revision:
            isNonEmptyString(revision) ? revision.trim() : drawing.revision || 'Rev A',
          batchNumber: batchNumber.trim(),
          status: 'IN_PROGRESS',
          createdById: actor.id
        },
        include: {
          drawing: true,
          createdBy: { select: { id: true, name: true, email: true } }
        }
      });

      const marker = await transaction.sksWorkspace.create({
        data: {
          inspectionSessionId: session.id,
          registeredById: actor.id,
          registrationSource: 'SKS_CREATE'
        }
      });

      return { ...marker, session };
    });

    return res.status(201).json({
      message: 'SKS workspace created successfully.',
      workspace
    });
  } catch (error) {
    return sendError(res, error, 'Create SKS workspace error');
  }
}

export async function registerExistingSksWorkspace(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    const { inspectionSessionId } = req.body;
    if (!isNonEmptyString(inspectionSessionId)) {
      return res.status(400).json({ error: 'inspectionSessionId is required.' });
    }

    const session = await prisma.inspectionSession.findUnique({
      where: { id: inspectionSessionId.trim() },
      include: {
        drawing: true,
        createdBy: { select: { id: true, name: true, email: true } },
        collaborators: { select: { userId: true } },
        sksWorkspace: true
      }
    });
    if (!session || !canRegisterSksSession(actor, session)) {
      return res.status(404).json({
        error: 'The session is unavailable for SKS registration.'
      });
    }
    if (session.sksWorkspace) {
      return res.status(409).json({
        error: 'This inspection session is already registered as an SKS workspace.'
      });
    }

    const workspace = await prisma.sksWorkspace.create({
      data: {
        inspectionSessionId: session.id,
        registeredById: actor.id,
        registrationSource: 'EXPLICIT_REGISTRATION'
      }
    });

    return res.status(201).json({
      message: 'Existing inspection session registered as an SKS workspace.',
      workspace: { ...workspace, session }
    });
  } catch (error) {
    return sendError(res, error, 'Register existing SKS workspace error');
  }
}

export async function getSksWorkspaceBySession(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    const workspace = await prisma.sksWorkspace.findUnique({
      where: { inspectionSessionId: req.params.inspectionSessionId },
      include: {
        inspectionSession: {
          include: {
            drawing: true,
            createdBy: { select: { id: true, name: true, email: true } },
            collaborators: { select: { userId: true } }
          }
        }
      }
    });

    if (
      !workspace ||
      !canAccessSksSession(actor, workspace.inspectionSession)
    ) {
      return res.status(404).json({ error: 'SKS workspace was not found.' });
    }

    const { collaborators, ...session } = workspace.inspectionSession;
    return res.json({
      workspace: {
        id: workspace.id,
        inspectionSessionId: workspace.inspectionSessionId,
        registrationSource: workspace.registrationSource,
        createdAt: workspace.createdAt,
        session
      }
    });
  } catch (error) {
    return sendError(res, error, 'Get SKS workspace error');
  }
}
