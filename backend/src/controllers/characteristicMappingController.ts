/**
 * Phase 3C: Characteristic Mapping Controller
 * Handles mapping relationships and review workflow
 */

import { Prisma, PrismaClient } from '@prisma/client';
import { Response } from 'express';
import { AuthRequest, AuthUser } from '../middleware/authMiddleware';
import { canAccessSksSession } from '../services/sksWorkspaceAccess';
import {
  parseCharacteristicMappingInput,
  parseMappingReviewInput,
  canCreateMapping,
  canUpdateMapping,
  canDeleteMapping,
  canReviewMapping,
  validateMappingTypeMatchesCharacteristics,
  determineNewMappingStatus,
  MappingStatus
} from '../services/characteristicMappingPolicy';

const prisma = new PrismaClient();

class CharacteristicMappingError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = 'CharacteristicMappingError';
  }
}

async function getActor(reqUser?: AuthUser) {
  if (!reqUser?.id) {
    throw new CharacteristicMappingError('Authentication is required.', 401);
  }

  const actor = await prisma.user.findUnique({
    where: { id: reqUser.id },
    select: { id: true, role: true }
  });
  if (!actor) {
    throw new CharacteristicMappingError('Authenticated user is no longer available.', 401);
  }
  return actor;
}

function sendError(res: Response, error: unknown, operation: string) {
  if (error instanceof CharacteristicMappingError) {
    return res.status(error.statusCode).json({ error: error.message });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    console.error(`${operation} - Prisma error:`, error.code, error.message);
    if (error.code === 'P2021') {
      return res.status(503).json({
        error: 'The characteristic mapping schema migration has not been applied.'
      });
    }
    if (error.code === 'P2002') {
      return res.status(409).json({
        error: 'This mapping already exists.'
      });
    }
    if (error.code === 'P2003') {
      return res.status(404).json({
        error: 'Referenced characteristic not found.'
      });
    }
  }

  console.error(`${operation}:`, error);
  return res.status(500).json({ error: 'Unable to complete the characteristic mapping request.' });
}

/**
 * GET /api/sks/workspaces/:workspaceId/mappings
 * List mappings with optional filtering by status or mappingType
 */
export async function listCharacteristicMappings(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    const { workspaceId } = req.params;
    const { status, mappingType } = req.query;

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
    const where: Prisma.CharacteristicMappingWhereInput = {
      sksWorkspaceId: workspaceId,
      deletedAt: null // Only return active mappings
    };

    if (status && typeof status === 'string') {
      where.status = status;
    }
    if (mappingType && typeof mappingType === 'string') {
      where.mappingType = mappingType;
    }

    // Get mappings
    const mappings = await prisma.characteristicMapping.findMany({
      where,
      include: {
        fromCharacteristic: {
          include: {
            source: { select: { documentName: true, sourceType: true } }
          }
        },
        toCharacteristic: {
          include: {
            source: { select: { documentName: true, sourceType: true } }
          }
        },
        createdBy: { select: { id: true, name: true } },
        reviews: {
          include: {
            reviewer: { select: { id: true, name: true } }
          },
          orderBy: { sequence: 'desc' },
          take: 1 // Only get latest review for list view
        },
        _count: {
          select: { reviews: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return res.json({ mappings });
  } catch (error) {
    return sendError(res, error, 'List characteristic mappings error');
  }
}

/**
 * POST /api/sks/workspaces/:workspaceId/mappings
 * Create a new characteristic mapping
 */
export async function createCharacteristicMapping(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    const { workspaceId } = req.params;

    if (!canCreateMapping(actor.role)) {
      return res.status(403).json({
        error: 'You do not have permission to create mappings.'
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
    const input = parseCharacteristicMappingInput(req.body);
    if (!input) {
      return res.status(400).json({
        error:
          'Invalid mapping data. Required: fromCharacteristicId, toCharacteristicId, mappingType'
      });
    }

    // Verify both characteristics exist and belong to this workspace
    const [fromChar, toChar] = await Promise.all([
      prisma.characteristic.findFirst({
        where: {
          id: input.fromCharacteristicId,
          source: { sksWorkspaceId: workspaceId }
        },
        select: { id: true, sourceType: true }
      }),
      prisma.characteristic.findFirst({
        where: {
          id: input.toCharacteristicId,
          source: { sksWorkspaceId: workspaceId }
        },
        select: { id: true, sourceType: true }
      })
    ]);

    if (!fromChar) {
      return res.status(404).json({
        error: 'Source characteristic not found in this workspace.'
      });
    }
    if (!toChar) {
      return res.status(404).json({
        error: 'Target characteristic not found in this workspace.'
      });
    }

    // Validate mapping type matches characteristics
    if (
      !validateMappingTypeMatchesCharacteristics(
        input.mappingType,
        fromChar.sourceType as any,
        toChar.sourceType as any
      )
    ) {
      return res.status(400).json({
        error: `Mapping type ${input.mappingType} does not match characteristic types (${fromChar.sourceType} → ${toChar.sourceType}).`
      });
    }

    // Check for existing mapping (including soft-deleted)
    const existingMapping = await prisma.characteristicMapping.findFirst({
      where: {
        fromCharacteristicId: input.fromCharacteristicId,
        toCharacteristicId: input.toCharacteristicId
      }
    });

    if (existingMapping) {
      if (existingMapping.deletedAt) {
        return res.status(409).json({
          error: 'A soft-deleted mapping exists for these characteristics. Cannot recreate deleted mappings to preserve audit trail integrity.'
        });
      } else {
        return res.status(409).json({
          error: 'A mapping already exists between these characteristics.'
        });
      }
    }

    // Create mapping
    const mapping = await prisma.characteristicMapping.create({
      data: {
        sksWorkspaceId: workspaceId,
        fromCharacteristicId: input.fromCharacteristicId,
        toCharacteristicId: input.toCharacteristicId,
        mappingType: input.mappingType,
        status: input.status || 'UNCONFIRMED',
        explanation: input.explanation,
        createdById: actor.id
      },
      include: {
        fromCharacteristic: {
          include: {
            source: { select: { documentName: true, sourceType: true } }
          }
        },
        toCharacteristic: {
          include: {
            source: { select: { documentName: true, sourceType: true } }
          }
        },
        createdBy: { select: { id: true, name: true } }
      }
    });

    return res.status(201).json({
      message: 'Characteristic mapping created successfully.',
      mapping
    });
  } catch (error) {
    return sendError(res, error, 'Create characteristic mapping error');
  }
}

/**
 * GET /api/sks/workspaces/:workspaceId/mappings/:id
 * Get a specific mapping with full review history
 */
export async function getCharacteristicMapping(req: AuthRequest, res: Response) {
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

    // Get mapping with full details
    const mapping = await prisma.characteristicMapping.findFirst({
      where: {
        id,
        sksWorkspaceId: workspaceId,
        deletedAt: null // Only return active mappings
      },
      include: {
        fromCharacteristic: {
          include: {
            source: true
          }
        },
        toCharacteristic: {
          include: {
            source: true
          }
        },
        createdBy: { select: { id: true, name: true, email: true } },
        reviews: {
          include: {
            reviewer: { select: { id: true, name: true, email: true } }
          },
          orderBy: { sequence: 'asc' }
        }
      }
    });

    if (!mapping) {
      return res.status(404).json({ error: 'Characteristic mapping not found.' });
    }

    return res.json({ mapping });
  } catch (error) {
    return sendError(res, error, 'Get characteristic mapping error');
  }
}

/**
 * PUT /api/sks/workspaces/:workspaceId/mappings/:id
 * Update mapping (status, explanation only - not characteristics)
 */
export async function updateCharacteristicMapping(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    const { workspaceId, id } = req.params;

    if (!canUpdateMapping(actor.role)) {
      return res.status(403).json({
        error: 'You do not have permission to update mappings.'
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

    // Get existing mapping
    const existing = await prisma.characteristicMapping.findFirst({
      where: {
        id,
        sksWorkspaceId: workspaceId,
        deletedAt: null // Only active mappings can be updated
      }
    });

    if (!existing) {
      return res.status(404).json({ error: 'Characteristic mapping not found.' });
    }

    // Only allow updating explanation
    const { explanation } = req.body;

    if (explanation === undefined || typeof explanation !== 'string') {
      return res.status(400).json({
        error: 'Only explanation can be updated.'
      });
    }

    // Update mapping
    const mapping = await prisma.characteristicMapping.update({
      where: { id },
      data: {
        explanation: explanation.trim() || null
      },
      include: {
        fromCharacteristic: {
          include: {
            source: { select: { documentName: true, sourceType: true } }
          }
        },
        toCharacteristic: {
          include: {
            source: { select: { documentName: true, sourceType: true } }
          }
        },
        createdBy: { select: { id: true, name: true } }
      }
    });

    return res.json({
      message: 'Characteristic mapping updated successfully.',
      mapping
    });
  } catch (error) {
    return sendError(res, error, 'Update characteristic mapping error');
  }
}

/**
 * DELETE /api/sks/workspaces/:workspaceId/mappings/:id
 * Soft-delete a mapping (ADMIN or creator of unconfirmed mappings)
 * Preserves mapping and reviews for audit trail
 */
export async function deleteCharacteristicMapping(req: AuthRequest, res: Response) {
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

    // Get existing mapping
    const existing = await prisma.characteristicMapping.findFirst({
      where: {
        id,
        sksWorkspaceId: workspaceId,
        deletedAt: null // Only active mappings can be deleted
      }
    });

    if (!existing) {
      return res.status(404).json({ error: 'Characteristic mapping not found or already deleted.' });
    }

    // Check delete permission
    const isCreator = existing.createdById === actor.id;
    if (!canDeleteMapping(actor.role, isCreator, existing.status as MappingStatus)) {
      return res.status(403).json({
        error: 'You do not have permission to delete this mapping.'
      });
    }

    // Soft delete mapping (preserves reviews for audit trail)
    await prisma.characteristicMapping.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        deletedById: actor.id
      }
    });

    return res.json({
      message: 'Characteristic mapping deleted successfully.'
    });
  } catch (error) {
    return sendError(res, error, 'Delete characteristic mapping error');
  }
}

/**
 * POST /api/sks/workspaces/:workspaceId/mappings/:id/reviews
 * Create a review for a mapping (ENGINEER/ADMIN only)
 */
export async function createMappingReview(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    const { workspaceId, id: mappingId } = req.params;

    if (!canReviewMapping(actor.role)) {
      return res.status(403).json({
        error: 'Only ENGINEER and ADMIN roles can review mappings.'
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

    // Get existing mapping
    const mapping = await prisma.characteristicMapping.findFirst({
      where: {
        id: mappingId,
        sksWorkspaceId: workspaceId,
        deletedAt: null // Cannot review deleted mappings
      },
      include: {
        reviews: {
          orderBy: { sequence: 'desc' },
          take: 1
        }
      }
    });

    if (!mapping) {
      return res.status(404).json({ error: 'Characteristic mapping not found.' });
    }

    // Parse review input
    const input = parseMappingReviewInput(req.body);
    if (!input) {
      return res.status(400).json({
        error: 'Invalid review data. Required: decision (CONFIRM/REJECT/REQUEST_CLARIFICATION)'
      });
    }

    // Determine new mapping status
    const newStatus = determineNewMappingStatus(
      mapping.status as MappingStatus,
      input.decision
    );

    // Create review and update mapping in transaction
    const result = await prisma.$transaction(async (tx) => {
      const latestReview = await tx.characteristicMappingReview.findFirst({
        where: { mappingId: mapping.id },
        orderBy: { sequence: 'desc' },
        select: { sequence: true }
      });
      const nextSequence = (latestReview?.sequence || 0) + 1;

      // Create review
      const review = await tx.characteristicMappingReview.create({
        data: {
          mappingId: mapping.id,
          reviewerId: actor.id,
          sequence: nextSequence,
          decision: input.decision,
          correction: input.correction,
          comment: input.comment
        },
        include: {
          reviewer: { select: { id: true, name: true, email: true } }
        }
      });

      const mappingInclude = {
        fromCharacteristic: {
          include: {
            source: { select: { documentName: true, sourceType: true } }
          }
        },
        toCharacteristic: {
          include: {
            source: { select: { documentName: true, sourceType: true } }
          }
        },
        createdBy: { select: { id: true, name: true } },
        reviews: {
          include: {
            reviewer: { select: { id: true, name: true } }
          },
          orderBy: { sequence: 'asc' as const }
        },
        _count: {
          select: { reviews: true }
        }
      };

      const updatedMapping =
        newStatus !== mapping.status
          ? await tx.characteristicMapping.update({
              where: { id: mapping.id },
              data: { status: newStatus },
              include: mappingInclude
            })
          : await tx.characteristicMapping.findUnique({
              where: { id: mapping.id },
              include: mappingInclude
            });

      return { review, mapping: updatedMapping };
    });

    return res.status(201).json({
      message: 'Mapping review created successfully.',
      review: result.review,
      mapping: result.mapping
    });
  } catch (error) {
    return sendError(res, error, 'Create mapping review error');
  }
}

/**
 * GET /api/sks/workspaces/:workspaceId/mappings/:id/reviews
 * Get all reviews for a mapping
 */
export async function listMappingReviews(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    const { workspaceId, id: mappingId } = req.params;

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

    // Verify mapping exists
    const mapping = await prisma.characteristicMapping.findFirst({
      where: {
        id: mappingId,
        sksWorkspaceId: workspaceId,
        deletedAt: null // Only active mappings have accessible review history
      }
    });

    if (!mapping) {
      return res.status(404).json({ error: 'Characteristic mapping not found.' });
    }

    // Get reviews
    const reviews = await prisma.characteristicMappingReview.findMany({
      where: { mappingId },
      include: {
        reviewer: { select: { id: true, name: true, email: true } }
      },
      orderBy: { sequence: 'asc' }
    });

    return res.json({ reviews });
  } catch (error) {
    return sendError(res, error, 'List mapping reviews error');
  }
}
