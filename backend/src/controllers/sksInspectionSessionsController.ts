import { Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthRequest } from '../middleware/authMiddleware';

const prisma = new PrismaClient();

/**
 * GET /api/sks-inspection-sessions
 * 
 * Get all inspection sessions that have SKS workspace (SKS inspection sessions only)
 * Returns sessions with aggregated metrics for SKS-specific features
 */
export async function getSksInspectionSessions(req: AuthRequest, res: Response) {
  try {
    const userId = req.user?.id;
    
    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    // Fetch all inspection sessions that have SKS workspace
    const sessions = await prisma.inspectionSession.findMany({
      where: {
        sksWorkspace: {
          isNot: null  // Only sessions with SKS workspace
        },
        // User can see sessions they created or are collaborating on
        OR: [
          { createdById: userId },
          {
            collaborators: {
              some: { userId: userId }
            }
          }
        ]
      },
      include: {
        createdBy: {
          select: {
            id: true,
            name: true,
            email: true
          }
        },
        drawing: {
          select: {
            name: true,
            revision: true,
            pageCount: true
          }
        },
        collaborators: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true
              }
            }
          }
        },
        sksWorkspace: {
          select: {
            id: true,
            createdAt: true,
            _count: {
              select: {
                engineeringAnalysisRuns: true,
                characteristicMappings: {
                  where: {
                    deletedAt: null  // Only count active mappings
                  }
                },
                inspectionPlans: true,
                inspectionExecutionRuns: true,
                sksLirReports: true
              }
            }
          }
        },
        _count: {
          select: {
            balloons: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    // Calculate additional metrics for each session
    const sessionsWithMetrics = await Promise.all(
      sessions.map(async (session) => {
        // Get total candidates detected across all analysis runs
        let totalCandidates = 0;
        
        if (session.sksWorkspace) {
          const candidatesCount = await prisma.engineeringAnalysisCandidate.count({
            where: {
              analysisRun: {
                sksWorkspaceId: session.sksWorkspace.id
              },
              isDeleted: false
            }
          });
          
          totalCandidates = candidatesCount;
        }

        return {
          ...session,
          sksWorkspace: session.sksWorkspace ? {
            ...session.sksWorkspace,
            totalCandidatesDetected: totalCandidates
          } : null
        };
      })
    );

    return res.json({
      success: true,
      sessions: sessionsWithMetrics,
      totalCount: sessionsWithMetrics.length
    });

  } catch (error) {
    console.error('Error fetching SKS inspection sessions:', error);
    return res.status(500).json({
      error: 'Failed to fetch SKS inspection sessions',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * GET /api/sks-inspection-sessions/:sessionId/summary
 * 
 * Get detailed summary for a specific SKS inspection session
 */
export async function getSksInspectionSessionSummary(req: AuthRequest, res: Response) {
  try {
    const userId = req.user?.id;
    const { sessionId } = req.params;

    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const session = await prisma.inspectionSession.findUnique({
      where: { id: sessionId },
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
        drawing: { select: { name: true, revision: true, pageCount: true, filePath: true } },
        collaborators: {
          include: { user: { select: { id: true, name: true, email: true } } }
        },
        sksWorkspace: {
          include: {
            engineeringAnalysisRuns: {
              select: {
                id: true,
                pageNumber: true,
                extractionMode: true,
                createdAt: true,
                _count: {
                  select: { candidates: { where: { isDeleted: false } } }
                }
              },
              orderBy: { createdAt: 'desc' }
            },
            inspectionPlans: {
              select: {
                id: true,
                planNumber: true,
                status: true,
                revision: true,
                createdAt: true
              },
              orderBy: { createdAt: 'desc' }
            },
            inspectionExecutionRuns: {
              select: {
                id: true,
                runNumber: true,
                status: true,
                startedAt: true,
                completedAt: true
              },
              orderBy: { startedAt: 'desc' }
            },
            sksLirReports: {
              select: {
                id: true,
                reportNumber: true,
                status: true,
                generatedAt: true
              },
              orderBy: { generatedAt: 'desc' }
            }
          }
        },
        _count: {
          select: {
            balloons: true
          }
        }
      }
    });

    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    // Check access
    const hasAccess = 
      session.createdById === userId ||
      session.collaborators.some(c => c.userId === userId);

    if (!hasAccess) {
      return res.status(403).json({ error: 'Access denied' });
    }

    return res.json({
      success: true,
      session
    });

  } catch (error) {
    console.error('Error fetching SKS inspection session summary:', error);
    return res.status(500).json({
      error: 'Failed to fetch session summary',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}
