/**
 * Phase 3C: Characteristic Source Controller
 * Handles CRUD operations for characteristic source documents
 */

import { Prisma, PrismaClient } from '@prisma/client';
import { Response } from 'express';
import { AuthRequest, AuthUser } from '../middleware/authMiddleware';
import { canAccessSksSession } from '../services/sksWorkspaceAccess';
import { parseCharacteristicSourceInput } from '../services/characteristicMappingPolicy';

const prisma = new PrismaClient();

class CharacteristicSourceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = 'CharacteristicSourceError';
  }
}

async function getActor(reqUser?: AuthUser) {
  if (!reqUser?.id) {
    throw new CharacteristicSourceError('Authentication is required.', 401);
  }

  const actor = await prisma.user.findUnique({
    where: { id: reqUser.id },
    select: { id: true, role: true }
  });
  if (!actor) {
    throw new CharacteristicSourceError('Authenticated user is no longer available.', 401);
  }
  return actor;
}

function sendError(res: Response, error: unknown, operation: string) {
  if (error instanceof CharacteristicSourceError) {
    return res.status(error.statusCode).json({ error: error.message });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    console.error(`${operation} - Prisma error:`, error.code, error.message);
    if (error.code === 'P2021') {
      return res.status(503).json({
        error: 'The characteristic mapping schema migration has not been applied.'
      });
    }
    if (error.code === 'P2003') {
      return res.status(404).json({
        error: 'Referenced workspace not found.'
      });
    }
  }

  console.error(`${operation}:`, error);
  return res.status(500).json({ error: 'Unable to complete the characteristic source request.' });
}

/**
 * GET /api/sks/workspaces/:workspaceId/sources
 * List all characteristic sources for a workspace
 */
export async function listCharacteristicSources(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    const { workspaceId } = req.params;

    // Verify workspace access
    const workspace = await prisma.sksWorkspace.findUnique({
      where: { id: workspaceId },
      include: {
        inspectionSession: {
          include: {
            createdBy: true,
            collaborators: { select: { userId: true } }
          }
        }
      }
    });

    if (!workspace) {
      return res.status(404).json({ error: 'SKS workspace not found.' });
    }

    if (!canAccessSksSession(actor, workspace.inspectionSession)) {
      return res.status(403).json({ error: 'You do not have access to this workspace.' });
    }

    // Get sources with characteristic counts
    const sources = await prisma.characteristicSource.findMany({
      where: { sksWorkspaceId: workspaceId },
      include: {
        uploadedBy: { select: { id: true, name: true, email: true } },
        _count: {
          select: { characteristics: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return res.json({ sources });
  } catch (error) {
    return sendError(res, error, 'List characteristic sources error');
  }
}

/**
 * POST /api/sks/workspaces/:workspaceId/sources
 * Create a new characteristic source
 */
export async function createCharacteristicSource(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    const { workspaceId } = req.params;

    // Verify workspace access
    const workspace = await prisma.sksWorkspace.findUnique({
      where: { id: workspaceId },
      include: {
        inspectionSession: {
          include: {
            createdBy: true,
            collaborators: { select: { userId: true } }
          }
        }
      }
    });

    if (!workspace) {
      return res.status(404).json({ error: 'SKS workspace not found.' });
    }

    if (!canAccessSksSession(actor, workspace.inspectionSession)) {
      return res.status(403).json({ error: 'You do not have access to this workspace.' });
    }

    // Parse and validate input
    const input = parseCharacteristicSourceInput(req.body);
    if (!input) {
      return res.status(400).json({
        error: 'Invalid characteristic source data. Required: sourceType, documentName'
      });
    }

    // Create source
    const source = await prisma.characteristicSource.create({
      data: {
        sksWorkspaceId: workspaceId,
        sourceType: input.sourceType,
        documentName: input.documentName,
        documentPath: input.documentPath,
        revision: input.revision,
        uploadedById: actor.id
      },
      include: {
        uploadedBy: { select: { id: true, name: true, email: true } }
      }
    });

    return res.status(201).json({
      message: 'Characteristic source created successfully.',
      source
    });
  } catch (error) {
    return sendError(res, error, 'Create characteristic source error');
  }
}

/**
 * GET /api/sks/workspaces/:workspaceId/sources/:sourceId
 * Get a specific characteristic source with its characteristics
 */
export async function getCharacteristicSource(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    const { workspaceId, sourceId } = req.params;

    // Verify workspace access
    const workspace = await prisma.sksWorkspace.findUnique({
      where: { id: workspaceId },
      include: {
        inspectionSession: {
          include: {
            createdBy: true,
            collaborators: { select: { userId: true } }
          }
        }
      }
    });

    if (!workspace) {
      return res.status(404).json({ error: 'SKS workspace not found.' });
    }

    if (!canAccessSksSession(actor, workspace.inspectionSession)) {
      return res.status(403).json({ error: 'You do not have access to this workspace.' });
    }

    // Get source with characteristics
    const source = await prisma.characteristicSource.findFirst({
      where: {
        id: sourceId,
        sksWorkspaceId: workspaceId
      },
      include: {
        uploadedBy: { select: { id: true, name: true, email: true } },
        characteristics: {
          include: {
            createdBy: { select: { id: true, name: true } },
            _count: {
              select: {
                mappingsFrom: true,
                mappingsTo: true
              }
            }
          },
          orderBy: { createdAt: 'asc' }
        }
      }
    });

    if (!source) {
      return res.status(404).json({ error: 'Characteristic source not found.' });
    }

    return res.json({ source });
  } catch (error) {
    return sendError(res, error, 'Get characteristic source error');
  }
}

/**
 * DELETE /api/sks/workspaces/:workspaceId/sources/:sourceId
 * Delete a characteristic source (cascades to characteristics)
 */
export async function deleteCharacteristicSource(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    const { workspaceId, sourceId } = req.params;

    // Verify workspace access
    const workspace = await prisma.sksWorkspace.findUnique({
      where: { id: workspaceId },
      include: {
        inspectionSession: {
          include: {
            createdBy: true,
            collaborators: { select: { userId: true } }
          }
        }
      }
    });

    if (!workspace) {
      return res.status(404).json({ error: 'SKS workspace not found.' });
    }

    if (!canAccessSksSession(actor, workspace.inspectionSession)) {
      return res.status(403).json({ error: 'You do not have access to this workspace.' });
    }

    // Only ADMIN or uploader can delete
    const source = await prisma.characteristicSource.findFirst({
      where: {
        id: sourceId,
        sksWorkspaceId: workspaceId
      }
    });

    if (!source) {
      return res.status(404).json({ error: 'Characteristic source not found.' });
    }

    if (actor.role !== 'ADMIN' && source.uploadedById !== actor.id) {
      return res.status(403).json({
        error: 'Only administrators or the uploader can delete characteristic sources.'
      });
    }

    // Delete source (cascades to characteristics and mappings)
    await prisma.characteristicSource.delete({
      where: { id: sourceId }
    });

    return res.json({
      message: 'Characteristic source deleted successfully.'
    });
  } catch (error) {
    return sendError(res, error, 'Delete characteristic source error');
  }
}
