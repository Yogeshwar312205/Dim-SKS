import { Prisma, PrismaClient } from '@prisma/client';
import { Response } from 'express';
import { AuthRequest } from '../middleware/authMiddleware';
import {
  analyzeSessionEngineeringPage,
  EngineeringAnalysisServiceError,
  EngineeringExtractionMode
} from '../services/engineeringAnalysisService';
import { canAccessSksSession } from '../services/sksWorkspaceAccess';
import {
  canInitiateSksEngineeringAnalysis,
  canReviewEngineeringInterpretation,
  EngineeringReviewRequest,
  parseEngineeringAnalysisOutput,
  parseEngineeringReviewRequest
} from '../services/sksEngineeringAnalysisPolicy';
import { exportEngineeringAnalysisToExcel } from '../services/engineeringAnalysisExporter';
import path from 'path';

const prisma = new PrismaClient();
const EXTRACTION_MODES = new Set(['auto', 'vector', 'non-vector', 'ai']);
type DatabaseClient = PrismaClient | Prisma.TransactionClient;

class SksEngineeringAnalysisError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = 'SksEngineeringAnalysisError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function serializeJson(value: unknown): string {
  const serialized = JSON.stringify(value);
  if (serialized === undefined) {
    throw new SksEngineeringAnalysisError(
      'Analysis evidence is missing a required JSON object.',
      502
    );
  }
  return serialized;
}

function parseStoredJson(value: string): unknown {
  return JSON.parse(value);
}

function presentCandidate<T extends {
  location: string;
  reviews?: Array<{ correction: string | null }>;
}>(candidate: T) {
  return {
    ...candidate,
    location: parseStoredJson(candidate.location),
    ...(candidate.reviews
      ? {
          reviews: candidate.reviews.map((review) => ({
            ...review,
            correction: review.correction
              ? parseStoredJson(review.correction)
              : null
          }))
        }
      : {})
  };
}

function presentRun<T extends {
  extractionInput: string;
  aiOutput: string;
  candidates: Array<{ location: string; reviews?: Array<{ correction: string | null }> }>;
}>(run: T) {
  return {
    ...run,
    candidateCount: run.candidates.length,
    extractionInput: parseStoredJson(run.extractionInput),
    aiOutput: parseStoredJson(run.aiOutput),
    candidates: run.candidates.map(presentCandidate)
  };
}

async function getActor(db: DatabaseClient, userId?: string) {
  if (!userId) {
    throw new SksEngineeringAnalysisError('Authentication is required.', 401);
  }
  const actor = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true }
  });
  if (!actor) {
    throw new SksEngineeringAnalysisError(
      'Authenticated user is no longer available.',
      401
    );
  }
  return actor;
}

async function getAuthorizedWorkspace(
  db: DatabaseClient,
  actor: { id: string; role: string },
  inspectionSessionId: string
) {
  const workspace = await db.sksWorkspace.findUnique({
    where: { inspectionSessionId },
    include: {
      inspectionSession: {
        select: {
          id: true,
          createdById: true,
          collaborators: { select: { userId: true } }
        }
      }
    }
  });
  if (
    !workspace ||
    !canAccessSksSession(actor, workspace.inspectionSession)
  ) {
    throw new SksEngineeringAnalysisError('SKS workspace was not found.', 404);
  }
  return workspace;
}

function sendError(res: Response, error: unknown, operation: string) {
  if (error instanceof SksEngineeringAnalysisError) {
    return res.status(error.statusCode).json({ error: error.message });
  }
  if (error instanceof EngineeringAnalysisServiceError) {
    return res.status(error.statusCode).json({ error: error.message });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2021') {
      return res.status(503).json({
        error: 'The SKS engineering-analysis database migration has not been applied.'
      });
    }
    if (error.code === 'P2002') {
      return res.status(409).json({
        error: 'A concurrent review was recorded. Reload the candidate and try again.'
      });
    }
  }
  console.error(`${operation}:`, error);
  return res.status(500).json({
    error: 'Unable to complete the SKS engineering-analysis request.'
  });
}

export async function listEngineeringAnalysisRuns(
  req: AuthRequest,
  res: Response
) {
  try {
    const actor = await getActor(prisma, req.user?.id);
    const workspace = await getAuthorizedWorkspace(
      prisma,
      actor,
      req.params.inspectionSessionId
    );
    const runs = await prisma.engineeringAnalysisRun.findMany({
      where: { sksWorkspaceId: workspace.id },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 25,
      include: {
        initiatedBy: { select: { id: true, name: true } },
        _count: { select: { candidates: true } }
      }
    });
    return res.json({
      runs: runs.map(({ _count, ...run }) => ({
        ...run,
        candidateCount: _count.candidates
      }))
    });
  } catch (error) {
    return sendError(res, error, 'List SKS engineering-analysis runs error');
  }
}

export async function createEngineeringAnalysisRun(
  req: AuthRequest,
  res: Response
) {
  try {
    const actor = await getActor(prisma, req.user?.id);
    const inspectionSessionId = req.params.inspectionSessionId;
    const workspace = await getAuthorizedWorkspace(
      prisma,
      actor,
      inspectionSessionId
    );
    if (!canInitiateSksEngineeringAnalysis(actor.role)) {
      return res.status(403).json({
        error: 'Your role cannot initiate SKS engineering analysis.'
      });
    }

    const pageNumber = req.body?.pageNumber ?? 1;
    const extractionMode = req.body?.extractionMode ?? 'auto';
    if (!Number.isInteger(pageNumber) || pageNumber < 1) {
      return res.status(400).json({ error: 'pageNumber must be a positive integer.' });
    }
    if (
      typeof extractionMode !== 'string' ||
      !EXTRACTION_MODES.has(extractionMode)
    ) {
      return res.status(400).json({
        error: 'extractionMode must be auto, vector, non-vector, or ai.'
      });
    }

    await prisma.engineeringAnalysisRun.count({
      where: { sksWorkspaceId: workspace.id }
    });
    const result = await analyzeSessionEngineeringPage({
      inspectionSessionId,
      pageNumber,
      extractionMode: extractionMode as EngineeringExtractionMode
    });
    const analysis = parseEngineeringAnalysisOutput(result.analysis);
    if (!analysis) {
      throw new SksEngineeringAnalysisError(
        'Engineering analysis returned an unusable structured response.',
        502
      );
    }

    const run = await prisma.$transaction(async (transaction) => {
      const currentActor = await getActor(transaction, req.user?.id);
      if (!canInitiateSksEngineeringAnalysis(currentActor.role)) {
        throw new SksEngineeringAnalysisError(
          'Your role cannot initiate SKS engineering analysis.',
          403
        );
      }
      const currentWorkspace = await getAuthorizedWorkspace(
        transaction,
        currentActor,
        inspectionSessionId
      );
      if (currentWorkspace.id !== workspace.id) {
        throw new SksEngineeringAnalysisError('SKS workspace changed during analysis.', 409);
      }

      return transaction.engineeringAnalysisRun.create({
        data: {
          sksWorkspaceId: currentWorkspace.id,
          initiatedById: currentActor.id,
          pageNumber,
          extractionMode,
          extractionInput: serializeJson(result.extractionInput),
          aiOutput: serializeJson(result.analysis),
          candidates: {
            create: analysis.items.map((item, candidateIndex) => ({
              candidateIndex,
              originalDimensionText: item.originalDimensionText,
              normalizedParameterName: item.normalizedParameterName,
              value: item.value,
              unit: item.unit,
              pageNumber: item.pageNumber,
              viewReference: item.viewReference,
              viewReferenceSource: item.viewReferenceSource,
              location: serializeJson(item.location),
              source: item.source,
              confidence: item.confidence,
              explanation: item.explanation,
              // LIR fields - from AI tolerance parsing
              nominalValue: item.nominalValue ?? null,
              specificationMin: item.specificationMin ?? null,
              specificationMax: item.specificationMax ?? null,
              toleranceType: item.toleranceType ?? null,
              mmr: item.recommendedMeasuringTool ?? null,  // AI-recommended measuring instrument
              originalAIExtraction: item.originalAIExtraction ?? null
            }))
          }
        },
        include: {
          initiatedBy: { select: { id: true, name: true } },
          candidates: { orderBy: { candidateIndex: 'asc' } }
        }
      });
    });

    return res.status(201).json({ run: presentRun(run) });
  } catch (error) {
    return sendError(res, error, 'Create SKS engineering-analysis run error');
  }
}

export async function getEngineeringAnalysisRun(
  req: AuthRequest,
  res: Response
) {
  try {
    const actor = await getActor(prisma, req.user?.id);
    const run = await prisma.engineeringAnalysisRun.findUnique({
      where: { id: req.params.runId },
      include: {
        workspace: {
          include: {
            inspectionSession: {
              select: {
                id: true,
                createdById: true,
                collaborators: { select: { userId: true } }
              }
            }
          }
        },
        initiatedBy: { select: { id: true, name: true } },
        candidates: {
          where: { isDeleted: false },
          orderBy: { candidateIndex: 'asc' },
          include: {
            reviews: {
              orderBy: { sequence: 'desc' },
              include: { reviewer: { select: { id: true, name: true } } }
            }
          }
        }
      }
    });
    if (
      !run ||
      !canAccessSksSession(actor, run.workspace.inspectionSession)
    ) {
      return res.status(404).json({ error: 'Engineering-analysis run was not found.' });
    }
    const result = {
      id: run.id,
      sksWorkspaceId: run.sksWorkspaceId,
      initiatedById: run.initiatedById,
      pageNumber: run.pageNumber,
      extractionMode: run.extractionMode,
      extractionInput: run.extractionInput,
      aiOutput: run.aiOutput,
      createdAt: run.createdAt,
      initiatedBy: run.initiatedBy,
      candidates: run.candidates
    };
    return res.json({ run: presentRun(result) });
  } catch (error) {
    return sendError(res, error, 'Get SKS engineering-analysis run error');
  }
}

export async function reviewEngineeringAnalysisCandidate(
  req: AuthRequest,
  res: Response
) {
  try {
    const reviewRequest: EngineeringReviewRequest | null =
      parseEngineeringReviewRequest(req.body);
    if (!reviewRequest) {
      return res.status(400).json({
        error: 'Provide a valid ACCEPT, CORRECT, or REJECT review request.'
      });
    }

    const review = await prisma.$transaction(async (transaction) => {
      const actor = await getActor(transaction, req.user?.id);
      if (!canReviewEngineeringInterpretation(actor.role)) {
        throw new SksEngineeringAnalysisError(
          'Only ENGINEER or ADMIN can review engineering interpretations.',
          403
        );
      }

      const candidate = await transaction.engineeringAnalysisCandidate.findUnique({
        where: { id: req.params.candidateId },
        include: {
          analysisRun: {
            include: {
              workspace: {
                include: {
                  inspectionSession: {
                    select: {
                      id: true,
                      createdById: true,
                      collaborators: { select: { userId: true } }
                    }
                  }
                }
              }
            }
          }
        }
      });
      if (
        !candidate ||
        !canAccessSksSession(actor, candidate.analysisRun.workspace.inspectionSession)
      ) {
        throw new SksEngineeringAnalysisError(
          'Engineering-analysis candidate was not found.',
          404
        );
      }

      const previous = await transaction.engineeringAnalysisReview.findFirst({
        where: { candidateId: candidate.id },
        orderBy: { sequence: 'desc' },
        select: { sequence: true }
      });
      return transaction.engineeringAnalysisReview.create({
        data: {
          candidateId: candidate.id,
          reviewerId: actor.id,
          sequence: (previous?.sequence || 0) + 1,
          decision: reviewRequest.decision,
          ...(reviewRequest.correction
            ? { correction: serializeJson(reviewRequest.correction) }
            : {}),
          comment: reviewRequest.comment
        },
        include: { reviewer: { select: { id: true, name: true } } }
      });
    });
    return res.status(201).json({
      review: {
        ...review,
        correction: review.correction
          ? parseStoredJson(review.correction)
          : null
      }
    });
  } catch (error) {
    return sendError(res, error, 'Review SKS engineering-analysis candidate error');
  }
}

export async function exportEngineeringAnalysisRun(
  req: AuthRequest,
  res: Response
) {
  try {
    const actor = await getActor(prisma, req.user?.id);
    const run = await prisma.engineeringAnalysisRun.findUnique({
      where: { id: req.params.runId },
      include: {
        workspace: {
          include: {
            inspectionSession: {
              select: {
                id: true,
                createdById: true,
                collaborators: { select: { userId: true } }
              }
            }
          }
        }
      }
    });

    if (
      !run ||
      !canAccessSksSession(actor, run.workspace.inspectionSession)
    ) {
      return res.status(404).json({ error: 'Engineering-analysis run was not found.' });
    }

    const format = req.query.format === 'standard' ? 'standard' : 'sks';
    const filePath = await exportEngineeringAnalysisToExcel({
      runId: req.params.runId,
      format
    });

    const fileName = path.basename(filePath);
    
    // Set proper headers for Excel file download
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Cache-Control', 'no-cache');
    
    return res.download(filePath, fileName, (err) => {
      if (err) {
        console.error('Error downloading file:', err);
        if (!res.headersSent) {
          return res.status(500).json({ error: 'Failed to download file' });
        }
      }
    });
  } catch (error) {
    return sendError(res, error, 'Export SKS engineering-analysis run error');
  }
}
