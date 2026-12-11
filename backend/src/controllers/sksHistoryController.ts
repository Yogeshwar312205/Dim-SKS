import { Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthRequest, AuthUser } from '../middleware/authMiddleware';
import { canAccessSksSession } from '../services/sksWorkspaceAccess';

const prisma = new PrismaClient();

async function getActor(reqUser?: AuthUser) {
  if (!reqUser?.id) return null;
  return prisma.user.findUnique({
    where: { id: reqUser.id },
    select: { id: true, role: true }
  });
}

/**
 * SKS History Controller
 * 
 * Provides comprehensive audit trail and activity timeline for SKS inspection sessions.
 * Tracks all phases: session creation, drawing upload, balloons, measurements, 
 * engineering analysis, reviews, and reports.
 */

interface HistoryEvent {
  id: string;
  timestamp: Date;
  phase: string;
  actor: {
    id: string;
    name: string;
    role: string;
  };
  details: any;
}

/**
 * GET /api/sks/history/session/:sessionId
 * Comprehensive history timeline for a specific SKS inspection session
 */
export async function getSksSessionHistory(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    if (!actor) {
      return res.status(401).json({ error: 'Authentication is required.' });
    }

    const { sessionId } = req.params;

    // Verify session exists and user has access
    const session = await prisma.inspectionSession.findUnique({
      where: { id: sessionId },
      include: {
        createdBy: { select: { id: true, name: true, role: true } },
        collaborators: { select: { userId: true } },
        drawing: { select: { name: true, revision: true, filePath: true, pageCount: true } }
      }
    });

    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    if (!canAccessSksSession(actor, session)) {
      return res.status(403).json({ error: 'You do not have access to this inspection session.' });
    }

    const history: HistoryEvent[] = [];

    // 1. Session Created
    history.push({
      id: `session-created-${session.id}`,
      timestamp: session.createdAt,
      phase: 'SESSION_CREATED',
      actor: session.createdBy,
      details: {
        sessionName: session.name,
        partNumber: session.partNumber,
        partName: session.partName,
        batchNumber: session.batchNumber,
        status: session.status
      }
    });

    // 2. Drawing Associated
    if (session.drawing) {
      history.push({
        id: `drawing-linked-${session.id}`,
        timestamp: session.createdAt,
        phase: 'DRAWING_LINKED',
        actor: session.createdBy,
        details: {
          drawingName: session.drawing.name,
          drawingPath: session.drawing.filePath,
          pageCount: session.drawing.pageCount,
          revision: session.drawing.revision
        }
      });
    }

    // 3. Collaborators Added
    const collaborators = await prisma.inspectionCollaborator.findMany({
      where: { inspectionSessionId: sessionId },
      include: {
        user: { select: { id: true, name: true, role: true } }
      },
      orderBy: { joinedAt: 'asc' }
    });

    for (const collab of collaborators) {
      history.push({
        id: `collaborator-${collab.id}`,
        timestamp: collab.joinedAt,
        phase: 'COLLABORATOR_ADDED',
        actor: collab.user,
        details: {
          collaboratorName: collab.user.name,
          collaboratorRole: collab.user.role,
          accessLevel: 'COLLABORATOR'
        }
      });
    }

    // 4. Balloons Created
    const balloons = await prisma.balloon.findMany({
      where: { inspectionSessionId: sessionId },
      include: {
        createdBy: { select: { id: true, name: true, role: true } }
      },
      orderBy: { createdAt: 'asc' }
    });

    for (const balloon of balloons) {
      history.push({
        id: `balloon-${balloon.id}`,
        timestamp: balloon.createdAt,
        phase: 'BALLOON_CREATED',
        actor: balloon.createdBy,
        details: {
          balloonNumber: balloon.balloonNumber,
          pageNumber: balloon.pageNumber,
          coordinates: { x: balloon.x, y: balloon.y }
        }
      });
    }

    // 5. Measurements Recorded/Updated
    const measurements = await prisma.measurement.findMany({
      where: {
        balloon: { inspectionSessionId: sessionId }
      },
      include: {
        balloon: { select: { balloonNumber: true } },
        updatedBy: { select: { id: true, name: true, role: true } }
      },
      orderBy: { updatedAt: 'asc' }
    });

    // Group measurements by updatedBy and timestamp to avoid duplicate events
    const measurementEvents: Map<string, HistoryEvent> = new Map();
    
    for (const measurement of measurements) {
      const actorId = measurement.updatedById || session.createdById;
      const key = `${actorId}-${measurement.updatedAt.toISOString()}`;
      
      if (!measurementEvents.has(key)) {
        measurementEvents.set(key, {
          id: `measurement-${measurement.id}`,
          timestamp: measurement.updatedAt,
          phase: 'MEASUREMENT_RECORDED',
          actor: measurement.updatedBy || session.createdBy,
          details: {
            balloons: [measurement.balloon.balloonNumber],
            extractionMode: measurement.extractionMode,
            count: 1
          }
        });
      } else {
        const event = measurementEvents.get(key)!;
        if (!event.details.balloons.includes(measurement.balloon.balloonNumber)) {
          event.details.balloons.push(measurement.balloon.balloonNumber);
          event.details.count++;
        }
      }
    }

    history.push(...Array.from(measurementEvents.values()));

    // 6. Engineering Analysis Runs
    const workspace = await prisma.sksWorkspace.findUnique({
      where: { inspectionSessionId: sessionId }
    });

    if (workspace) {
      const analysisRuns = await prisma.engineeringAnalysisRun.findMany({
        where: { sksWorkspaceId: workspace.id },
        include: {
          initiatedBy: { select: { id: true, name: true, role: true } }
        },
        orderBy: { createdAt: 'asc' }
      });

      for (const run of analysisRuns) {
        history.push({
          id: `analysis-${run.id}`,
          timestamp: run.createdAt,
          phase: 'ENGINEERING_ANALYSIS',
          actor: run.initiatedBy,
          details: {
            pageNumber: run.pageNumber,
            extractionMode: run.extractionMode,
            status: 'COMPLETED' // Assuming completed if record exists
          }
        });

        // 7. Analysis Candidates Generated
        const candidates = await prisma.engineeringAnalysisCandidate.findMany({
          where: { analysisRunId: run.id },
          orderBy: { confidence: 'desc' }
        });

        if (candidates.length > 0) {
          history.push({
            id: `candidates-${run.id}`,
            timestamp: run.createdAt,
            phase: 'CANDIDATES_GENERATED',
            actor: run.initiatedBy,
            details: {
              candidateCount: candidates.length,
              topCandidates: candidates.slice(0, 3).map((c: any) => ({
                parameterName: c.normalizedParameterName,
                value: c.value,
                unit: c.unit,
                confidence: c.confidence
              }))
            }
          });
        }

        // 8. Engineering Analysis Reviews
        const reviews = await prisma.engineeringAnalysisReview.findMany({
          where: {
            candidate: {
              analysisRunId: run.id
            }
          },
          include: {
            reviewer: { select: { id: true, name: true, role: true } },
            candidate: { 
              select: { 
                normalizedParameterName: true,
                originalDimensionText: true 
              } 
            }
          },
          orderBy: { createdAt: 'asc' }
        });

        for (const review of reviews) {
          history.push({
            id: `review-${review.id}`,
            timestamp: review.createdAt,
            phase: 'ANALYSIS_REVIEWED',
            actor: review.reviewer,
            details: {
              decision: review.decision,
              parameterName: review.candidate.normalizedParameterName,
              originalText: review.candidate.originalDimensionText,
              correction: review.correction,
              comment: review.comment
            }
          });
        }
      }

      // 8b. Phase 3C Characteristic Mapping Events
      const charSources = await prisma.characteristicSource.findMany({
        where: { sksWorkspaceId: workspace.id },
        include: {
          uploadedBy: { select: { id: true, name: true, role: true } }
        },
        orderBy: { createdAt: 'asc' }
      });

      for (const src of charSources) {
        if (src.uploadedBy) {
          history.push({
            id: `char-source-${src.id}`,
            timestamp: src.createdAt,
            phase: 'CHARACTERISTIC_SOURCE_ADDED',
            actor: src.uploadedBy,
            details: {
              sourceType: src.sourceType,
              documentName: src.documentName,
              revision: src.revision
            }
          });
        }
      }

      const charMappings = await prisma.characteristicMapping.findMany({
        where: { sksWorkspaceId: workspace.id },
        // Include soft-deleted mappings for complete audit trail
        include: {
          createdBy: { select: { id: true, name: true, role: true } },
          deletedBy: { select: { id: true, name: true, role: true } },
          fromCharacteristic: { select: { sourceType: true, description: true, characteristicNumber: true } },
          toCharacteristic: { select: { sourceType: true, description: true, characteristicNumber: true } },
          reviews: {
            include: {
              reviewer: { select: { id: true, name: true, role: true } }
            },
            orderBy: { sequence: 'asc' }
          }
        },
        orderBy: { createdAt: 'asc' }
      });

      for (const mapping of charMappings) {
        history.push({
          id: `char-mapping-${mapping.id}`,
          timestamp: mapping.createdAt,
          phase: 'CHARACTERISTIC_MAPPING_CREATED',
          actor: mapping.createdBy,
          details: {
            mappingType: mapping.mappingType,
            status: mapping.status,
            from: mapping.fromCharacteristic.description,
            to: mapping.toCharacteristic.description
          }
        });

        for (const rev of mapping.reviews) {
          history.push({
            id: `char-mapping-review-${rev.id}`,
            timestamp: rev.createdAt,
            phase: 'MAPPING_REVIEWED',
            actor: rev.reviewer,
            details: {
              decision: rev.decision,
              mappingType: mapping.mappingType,
              from: mapping.fromCharacteristic.description,
              to: mapping.toCharacteristic.description,
              comment: rev.comment,
              correction: rev.correction
            }
          });
        }

        // Add deletion event if mapping was soft-deleted
        if (mapping.deletedAt && mapping.deletedBy) {
          history.push({
            id: `char-mapping-deleted-${mapping.id}`,
            timestamp: mapping.deletedAt,
            phase: 'CHARACTERISTIC_MAPPING_DELETED',
            actor: {
              id: mapping.deletedBy.id,
              name: mapping.deletedBy.name,
              role: mapping.deletedBy.role
            },
            details: {
              mappingType: mapping.mappingType,
              status: mapping.status,
              from: mapping.fromCharacteristic.description,
              to: mapping.toCharacteristic.description
            }
          });
        }
      }
    }

    // 9. Reports Generated
    const reports = await prisma.report.findMany({
      where: { inspectionSessionId: sessionId },
      include: {
        generatedBy: { select: { id: true, name: true, role: true } }
      },
      orderBy: { createdAt: 'asc' }
    });

    for (const report of reports) {
      history.push({
        id: `report-${report.id}`,
        timestamp: report.createdAt,
        phase: 'REPORT_GENERATED',
        actor: report.generatedBy,
        details: {
          reportType: report.type,
          filePath: report.filePath
        }
      });
    }

    // Sort all events chronologically
    history.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    res.json({
      sessionId,
      sessionName: session.name,
      partNumber: session.partNumber,
      totalEvents: history.length,
      history
    });

  } catch (error) {
    console.error('[SKS History] Error fetching session history:', error);
    res.status(500).json({ 
      error: 'Failed to fetch session history',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * GET /api/sks/history/workspace/:workspaceId
 * Comprehensive history timeline for all sessions in an SKS workspace
 */
export async function getSksWorkspaceHistory(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    if (!actor) {
      return res.status(401).json({ error: 'Authentication is required.' });
    }

    const { workspaceId } = req.params;

    // Verify workspace exists and actor has access
    const workspace = await prisma.sksWorkspace.findUnique({
      where: { id: workspaceId },
      include: {
        inspectionSession: {
          select: {
            id: true,
            name: true,
            partNumber: true,
            createdById: true,
            collaborators: { select: { userId: true } }
          }
        }
      }
    });

    if (!workspace) {
      return res.status(404).json({ error: 'Workspace not found' });
    }

    if (!canAccessSksSession(actor, workspace.inspectionSession)) {
      return res.status(403).json({ error: 'You do not have access to this workspace.' });
    }

    // Fetch history for the workspace's inspection session
    // Note: Since workspace is 1:1 with inspection session, 
    // we redirect to the session history with the correct sessionId
    req.params.sessionId = workspace.inspectionSessionId;
    return getSksSessionHistory(req, res);
    
  } catch (error) {
    console.error('[SKS History] Error fetching workspace history:', error);
    res.status(500).json({ 
      error: 'Failed to fetch workspace history',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}
