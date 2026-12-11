/**
 * Phase 3C: Characteristic Controller
 * Handles CRUD operations for characteristics (drawing, nomenclature, LIR)
 */

import { Prisma, PrismaClient } from '@prisma/client';
import { Response } from 'express';
import { AuthRequest, AuthUser } from '../middleware/authMiddleware';
import { canAccessSksSession } from '../services/sksWorkspaceAccess';
import {
  parseCharacteristicInput,
  parseCharacteristicUpdateInput,
  canCreateCharacteristic,
  canUpdateCharacteristic,
  canDeleteCharacteristic,
  canViewCharacteristics
} from '../services/characteristicMappingPolicy';

const prisma = new PrismaClient();

class CharacteristicError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = 'CharacteristicError';
  }
}

async function getActor(reqUser?: AuthUser) {
  if (!reqUser?.id) {
    throw new CharacteristicError('Authentication is required.', 401);
  }

  const actor = await prisma.user.findUnique({
    where: { id: reqUser.id },
    select: { id: true, role: true }
  });
  if (!actor) {
    throw new CharacteristicError('Authenticated user is no longer available.', 401);
  }
  return actor;
}

function sendError(res: Response, error: unknown, operation: string) {
  if (error instanceof CharacteristicError) {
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
        error: 'Referenced source or drawing candidate not found.'
      });
    }
    if (error.code === 'P2002') {
      return res.status(409).json({
        error: 'This drawing candidate has already been imported as a characteristic.'
      });
    }
  }

  console.error(`${operation}:`, error);
  return res.status(500).json({ error: 'Unable to complete the characteristic request.' });
}

/**
 * GET /api/sks/workspaces/:workspaceId/characteristics
 * List characteristics with optional filtering by sourceType
 */
export async function listCharacteristics(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    const { workspaceId } = req.params;
    const { sourceType } = req.query;

    if (!canViewCharacteristics(actor.role)) {
      return res.status(403).json({ error: 'You do not have permission to view characteristics.' });
    }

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

    // Build filter
    const where: Prisma.CharacteristicWhereInput = {
      source: {
        sksWorkspaceId: workspaceId
      }
    };

    if (sourceType && typeof sourceType === 'string') {
      where.sourceType = sourceType;
    }

    // Get characteristics
    const characteristics = await prisma.characteristic.findMany({
      where,
      include: {
        source: {
          select: {
            id: true,
            sourceType: true,
            documentName: true
          }
        },
        createdBy: { select: { id: true, name: true } },
        drawingCandidate: {
          select: {
            id: true,
            originalDimensionText: true,
            normalizedParameterName: true,
            value: true,
            unit: true,
            pageNumber: true,
            viewReference: true,
            location: true,
            source: true,
            confidence: true,
            explanation: true,
            reviews: {
              orderBy: { sequence: 'desc' },
              include: {
                reviewer: { select: { id: true, name: true } }
              }
            }
          }
        },
        _count: {
          select: {
            mappingsFrom: true,
            mappingsTo: true
          }
        }
      },
      orderBy: [
        { sourceType: 'asc' },
        { characteristicNumber: 'asc' },
        { createdAt: 'asc' }
      ]
    });

    return res.json({ characteristics });
  } catch (error) {
    return sendError(res, error, 'List characteristics error');
  }
}

/**
 * POST /api/sks/workspaces/:workspaceId/characteristics
 * Create a new characteristic
 */
export async function createCharacteristic(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    const { workspaceId } = req.params;

    if (!canCreateCharacteristic(actor.role)) {
      return res.status(403).json({
        error: 'You do not have permission to create characteristics.'
      });
    }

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
    const input = parseCharacteristicInput(req.body);
    if (!input) {
      return res.status(400).json({
        error: 'Invalid characteristic data. Required: sourceId, sourceType, description'
      });
    }

    // Verify source exists and belongs to this workspace
    const source = await prisma.characteristicSource.findFirst({
      where: {
        id: input.sourceId,
        sksWorkspaceId: workspaceId
      }
    });

    if (!source) {
      return res.status(404).json({
        error: 'Characteristic source not found in this workspace.'
      });
    }

    if (source.sourceType !== 'MANUAL' && source.sourceType !== input.sourceType) {
      return res.status(400).json({
        error: `Characteristic source type ${input.sourceType} does not match source document type ${source.sourceType}.`
      });
    }

    if (input.drawingCandidateId) {
      const candidate = await prisma.engineeringAnalysisCandidate.findFirst({
        where: {
          id: input.drawingCandidateId,
          analysisRun: {
            sksWorkspaceId: workspaceId
          }
        },
        select: { id: true }
      });
      if (!candidate) {
        return res.status(404).json({
          error: 'Engineering analysis candidate not found in this workspace.'
        });
      }
    }

    // Create characteristic
    const characteristic = await prisma.characteristic.create({
      data: {
        sourceId: input.sourceId,
        sourceType: input.sourceType,
        characteristicNumber: input.characteristicNumber,
        description: input.description,
        specification: input.specification,
        unit: input.unit,
        pageReference: input.pageReference,
        locationReference: input.locationReference,
        drawingCandidateId: input.drawingCandidateId,
        metadata: JSON.stringify(input.metadata || {}),
        createdById: actor.id
      },
      include: {
        source: {
          select: {
            id: true,
            sourceType: true,
            documentName: true
          }
        },
        createdBy: { select: { id: true, name: true } }
      }
    });

    return res.status(201).json({
      message: 'Characteristic created successfully.',
      characteristic
    });
  } catch (error) {
    return sendError(res, error, 'Create characteristic error');
  }
}

/**
 * GET /api/sks/workspaces/:workspaceId/characteristics/:id
 * Get a specific characteristic with mappings
 */
export async function getCharacteristic(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    const { workspaceId, id } = req.params;

    if (!canViewCharacteristics(actor.role)) {
      return res.status(403).json({ error: 'You do not have permission to view characteristics.' });
    }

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

    // Get characteristic with mappings
    const characteristic = await prisma.characteristic.findFirst({
      where: {
        id,
        source: {
          sksWorkspaceId: workspaceId
        }
      },
      include: {
        source: true,
        createdBy: { select: { id: true, name: true, email: true } },
        drawingCandidate: true,
        mappingsFrom: {
          include: {
            toCharacteristic: {
              include: {
                source: { select: { documentName: true } }
              }
            },
            reviews: {
              include: {
                reviewer: { select: { id: true, name: true } }
              },
              orderBy: { sequence: 'asc' }
            }
          }
        },
        mappingsTo: {
          include: {
            fromCharacteristic: {
              include: {
                source: { select: { documentName: true } }
              }
            },
            reviews: {
              include: {
                reviewer: { select: { id: true, name: true } }
              },
              orderBy: { sequence: 'asc' }
            }
          }
        }
      }
    });

    if (!characteristic) {
      return res.status(404).json({ error: 'Characteristic not found.' });
    }

    return res.json({ characteristic });
  } catch (error) {
    return sendError(res, error, 'Get characteristic error');
  }
}

/**
 * PUT /api/sks/workspaces/:workspaceId/characteristics/:id
 * Update a characteristic
 */
export async function updateCharacteristic(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    const { workspaceId, id } = req.params;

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

    // Get existing characteristic
    const existing = await prisma.characteristic.findFirst({
      where: {
        id,
        source: {
          sksWorkspaceId: workspaceId
        }
      }
    });

    if (!existing) {
      return res.status(404).json({ error: 'Characteristic not found.' });
    }

    // Check update permission
    const isCreator = existing.createdById === actor.id;
    if (!canUpdateCharacteristic(actor.role, isCreator)) {
      return res.status(403).json({
        error: 'You do not have permission to update this characteristic.'
      });
    }

    // Parse update input
    const updateInput = parseCharacteristicUpdateInput(req.body);
    if (!updateInput) {
      return res.status(400).json({
        error: 'Provide at least one valid field to update (description cannot be empty).'
      });
    }

    const updateData: Prisma.CharacteristicUpdateInput = {};
    if (updateInput.description !== undefined) {
      updateData.description = updateInput.description;
    }
    if (updateInput.specification !== undefined) {
      updateData.specification = updateInput.specification;
    }
    if (updateInput.unit !== undefined) {
      updateData.unit = updateInput.unit;
    }
    if (updateInput.characteristicNumber !== undefined) {
      updateData.characteristicNumber = updateInput.characteristicNumber;
    }
    if (updateInput.pageReference !== undefined) {
      updateData.pageReference = updateInput.pageReference;
    }
    if (updateInput.locationReference !== undefined) {
      updateData.locationReference = updateInput.locationReference;
    }
    if (updateInput.metadata !== undefined) {
      updateData.metadata = JSON.stringify(updateInput.metadata);
    }

    // Update characteristic
    const characteristic = await prisma.characteristic.update({
      where: { id },
      data: updateData,
      include: {
        source: {
          select: {
            id: true,
            sourceType: true,
            documentName: true
          }
        },
        createdBy: { select: { id: true, name: true } }
      }
    });

    return res.json({
      message: 'Characteristic updated successfully.',
      characteristic
    });
  } catch (error) {
    return sendError(res, error, 'Update characteristic error');
  }
}

/**
 * DELETE /api/sks/workspaces/:workspaceId/characteristics/:id
 * Delete a characteristic (only if no mappings exist or user is ADMIN)
 */
export async function deleteCharacteristic(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    const { workspaceId, id } = req.params;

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

    // Get existing characteristic with mapping counts
    const existing = await prisma.characteristic.findFirst({
      where: {
        id,
        source: {
          sksWorkspaceId: workspaceId
        }
      },
      include: {
        _count: {
          select: {
            mappingsFrom: true,
            mappingsTo: true
          }
        }
      }
    });

    if (!existing) {
      return res.status(404).json({ error: 'Characteristic not found.' });
    }

    // Check delete permission
    const isCreator = existing.createdById === actor.id;
    if (!canDeleteCharacteristic(actor.role, isCreator)) {
      return res.status(403).json({
        error: 'You do not have permission to delete this characteristic.'
      });
    }

    // Warn if mappings exist
    const mappingCount = existing._count.mappingsFrom + existing._count.mappingsTo;
    if (mappingCount > 0 && actor.role !== 'ADMIN') {
      return res.status(409).json({
        error: `Cannot delete characteristic with ${mappingCount} existing mapping(s). Remove mappings first or contact an administrator.`
      });
    }

    // Delete characteristic (cascades to mappings)
    await prisma.characteristic.delete({
      where: { id }
    });

    return res.json({
      message: 'Characteristic deleted successfully.'
    });
  } catch (error) {
    return sendError(res, error, 'Delete characteristic error');
  }
}
