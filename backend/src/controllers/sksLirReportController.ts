import { Response } from 'express';
import { AuthRequest, AuthUser } from '../middleware/authMiddleware';
import { PrismaClient } from '@prisma/client';
import { canAccessSksSession } from '../services/sksWorkspaceAccess';
import { generateSksLirReport, generateLirFilename, LirReportData, LirReportItem } from '../services/sksLirGenerator';
import { isTemplateConfigured } from '../config/sksLirTemplate';
import path from 'path';

const prisma = new PrismaClient();

async function getActor(reqUser?: AuthUser) {
  if (!reqUser?.id) return null;
  return prisma.user.findUnique({
    where: { id: reqUser.id },
    select: { id: true, role: true }
  });
}

// GET /api/sks/workspaces/:workspaceId/lir-reports
export async function listSksLirReports(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    if (!actor) return res.status(401).json({ error: 'Authentication required' });
    
    const { workspaceId } = req.params;

    const workspace = await prisma.sksWorkspace.findUnique({
      where: { id: workspaceId },
      include: { inspectionSession: { include: { createdBy: true, collaborators: { select: { userId: true } } } } }
    });

    if (!workspace) return res.status(404).json({ error: 'Workspace not found' });
    if (!canAccessSksSession(actor, workspace.inspectionSession)) return res.status(403).json({ error: 'Access denied' });

    const reports = await prisma.sksLirReport.findMany({
      where: { sksWorkspaceId: workspaceId },
      include: {
        plan: { select: { planNumber: true, revision: true, title: true } },
        executionRun: { select: { runNumber: true, status: true } },
        generatedBy: { select: { id: true, name: true } }
      },
      orderBy: { generatedAt: 'desc' }
    });

    return res.json({ reports });
  } catch (error: any) {
    console.error('List SKS LIR reports error:', error);
    return res.status(500).json({ error: 'Failed to list reports' });
  }
}

// GET /api/sks/workspaces/:workspaceId/lir-reports/:reportId
export async function getSksLirReport(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    if (!actor) return res.status(401).json({ error: 'Authentication required' });
    
    const { workspaceId, reportId } = req.params;

    const report = await prisma.sksLirReport.findFirst({
      where: { id: reportId, sksWorkspaceId: workspaceId },
      include: {
        plan: { include: { items: { orderBy: { sequence: 'asc' } } } },
        executionRun: {
          include: {
            observations: {
              include: {
                planItem: true,
                corrections: {
                  include: { correctedBy: { select: { id: true, name: true } } },
                  orderBy: { correctedAt: 'asc' }
                }
              }
            }
          }
        },
        generatedBy: { select: { id: true, name: true } }
      }
    });

    if (!report) return res.status(404).json({ error: 'Report not found' });

    const workspace = await prisma.sksWorkspace.findUnique({
      where: { id: workspaceId },
      include: { inspectionSession: { include: { createdBy: true, collaborators: { select: { userId: true } } } } }
    });

    if (!workspace || !canAccessSksSession(actor, workspace.inspectionSession)) return res.status(403).json({ error: 'Access denied' });

    return res.json({ report });
  } catch (error: any) {
    console.error('Get SKS LIR report error:', error);
    return res.status(500).json({ error: 'Failed to get report' });
  }
}

// POST /api/sks/workspaces/:workspaceId/lir-reports
export async function createSksLirReport(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    if (!actor) return res.status(401).json({ error: 'Authentication required' });
    
    if (actor.role !== 'ADMIN' && actor.role !== 'ENGINEER') {
      return res.status(403).json({ error: 'Only ENGINEER/ADMIN can generate LIR reports' });
    }

    const { workspaceId } = req.params;
    const { planId, executionRunId, reportNumber } = req.body;

    const workspace = await prisma.sksWorkspace.findUnique({
      where: { id: workspaceId },
      include: { inspectionSession: { include: { createdBy: true, collaborators: { select: { userId: true } } } } }
    });

    if (!workspace) return res.status(404).json({ error: 'Workspace not found' });
    if (!canAccessSksSession(actor, workspace.inspectionSession)) return res.status(403).json({ error: 'Access denied' });

    const plan = await prisma.inspectionPlan.findFirst({
      where: { id: planId, sksWorkspaceId: workspaceId, status: 'APPROVED' },
      include: { items: true }
    });

    if (!plan) return res.status(404).json({ error: 'Approved plan not found' });

    const run = await prisma.inspectionExecutionRun.findFirst({
      where: { id: executionRunId, planId },
      include: { 
        observations: true,
        inspector: { select: { id: true, name: true } }
      }
    });

    if (!run) return res.status(404).json({ error: 'Execution run not found' });
    if (run.status !== 'SUBMITTED' && run.status !== 'COMPLETED') {
      return res.status(409).json({ error: 'Run must be submitted before generating LIR report' });
    }

    // Validate readiness
    const missingObs: string[] = [];
    const unresolvedCriteria: string[] = [];
    const failedItems: string[] = [];

    for (const item of plan.items) {
      const obs = run.observations.filter(o => o.planItemId === item.id);
      if (obs.length === 0) {
        missingObs.push(`Item ${item.sequence}: ${item.characteristicName}`);
      } else {
        for (const o of obs) {
          if (o.evaluationStatus === 'UNRESOLVED_CRITERIA') {
            unresolvedCriteria.push(`Item ${item.sequence}, Sample ${o.sampleIndex}: ${item.characteristicName}`);
          } else if (o.evaluationStatus === 'FAIL') {
            failedItems.push(`Item ${item.sequence}, Sample ${o.sampleIndex}: ${item.characteristicName}`);
          }
        }
      }
    }

    const metadata = {
      missingObservations: missingObs,
      unresolvedCriteria,
      failedMeasurements: failedItems,
      validationTimestamp: new Date().toISOString()
    };

    // Check if template is configured
    const templateConfigured = isTemplateConfigured();
    const initialStatus = templateConfigured ? 'DRAFT' : 'PENDING_TEMPLATE';

    const report = await prisma.sksLirReport.create({
      data: {
        sksWorkspaceId: workspaceId,
        inspectionSessionId: workspace.inspectionSessionId,
        planId,
        executionRunId,
        reportNumber,
        status: initialStatus,
        generatedById: actor.id,
        metadata: JSON.stringify(metadata)
      },
      include: {
        plan: { select: { planNumber: true, revision: true } },
        executionRun: { select: { runNumber: true, inspector: { select: { name: true } } } },
        generatedBy: { select: { id: true, name: true } }
      }
    });

    // If template is configured and data is ready, generate the report
    let filePath: string | undefined;
    if (templateConfigured && missingObs.length === 0 && unresolvedCriteria.length === 0) {
      try {
        // Prepare report data
        const reportData: LirReportData = {
          reportNumber: report.reportNumber,
          date: new Date().toISOString().split('T')[0],
          inspector: run.inspector?.name || 'Unknown',
          partNumber: workspace.inspectionSession.partNumber,
          partName: workspace.inspectionSession.partName,
          revision: workspace.inspectionSession.revision || 'Rev A',
          batchNumber: workspace.inspectionSession.batchNumber,
          items: plan.items.map(item => {
            const observations = run.observations.filter(o => o.planItemId === item.id);
            // For multi-sample items, we'll use the first observation or aggregate
            const obs = observations[0];
            
            return {
              sequence: item.sequence,
              characteristicNumber: item.characteristicNumber,
              characteristicName: item.characteristicName,
              specification: item.specification,
              upperTolerance: item.upperTolerance ?? undefined,
              lowerTolerance: item.lowerTolerance ?? undefined,
              unit: item.unit,
              measurementMethod: item.measurementMethod,
              actualValue: obs?.actualValue,
              actualNumeric: obs?.actualNumeric ?? undefined,
              evaluationStatus: obs?.evaluationStatus || 'PENDING',
              remarks: obs?.remarks
            } as LirReportItem;
          })
        };

        const filename = generateLirFilename(report.reportNumber, workspace.inspectionSession.partNumber);
        const reportsDir = path.join(process.cwd(), 'reports');
        filePath = path.join(reportsDir, filename);

        const result = await generateSksLirReport(reportData, filePath);
        
        if (result.success) {
          // Update report with file path and status
          await prisma.sksLirReport.update({
            where: { id: report.id },
            data: {
              status: 'GENERATED',
              filePath: result.filePath
            }
          });
        }
      } catch (error: any) {
        console.error('Error generating LIR file:', error);
        // Report is created but file generation failed - leave as DRAFT
      }
    }

    return res.status(201).json({
      report: {
        ...report,
        filePath,
        templateConfigured
      },
      validation: {
        ready: missingObs.length === 0 && unresolvedCriteria.length === 0,
        missingObservations: missingObs,
        unresolvedCriteria,
        failedMeasurements: failedItems
      }
    });
  } catch (error: any) {
    console.error('Create SKS LIR report error:', error);
    return res.status(500).json({ error: 'Failed to create report' });
  }
}

// GET /api/sks/workspaces/:workspaceId/lir-reports/:reportId/download
export async function downloadSksLirReport(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    if (!actor) return res.status(401).json({ error: 'Authentication required' });
    
    const { workspaceId, reportId } = req.params;

    const report = await prisma.sksLirReport.findFirst({
      where: { id: reportId, sksWorkspaceId: workspaceId }
    });

    if (!report) return res.status(404).json({ error: 'Report not found' });

    const workspace = await prisma.sksWorkspace.findUnique({
      where: { id: workspaceId },
      include: { inspectionSession: { include: { createdBy: true, collaborators: { select: { userId: true } } } } }
    });

    if (!workspace || !canAccessSksSession(actor, workspace.inspectionSession)) return res.status(403).json({ error: 'Access denied' });

    if (report.status === 'PENDING_TEMPLATE') {
      return res.status(409).json({ 
        error: 'Official SKS LIR template not configured. Report cannot be generated.',
        message: 'Please configure the template using the template configuration endpoint.'
      });
    }

    if (!report.filePath) {
      return res.status(404).json({ error: 'Report file not generated yet' });
    }

    // Serve the file
    const filename = path.basename(report.filePath);
    res.download(report.filePath, filename, (err) => {
      if (err) {
        console.error('Download error:', err);
        if (!res.headersSent) {
          return res.status(500).json({ error: 'Failed to download report' });
        }
      }
    });
  } catch (error: any) {
    console.error('Download SKS LIR report error:', error);
    return res.status(500).json({ error: 'Failed to download report' });
  }
}


// GET /api/sks/template-config
export async function getTemplateConfiguration(req: AuthRequest, res: Response) {
  try {
    const actor = await getActor(req.user);
    if (!actor) return res.status(401).json({ error: 'Authentication required' });
    
    const configured = isTemplateConfigured();
    
    return res.json({
      configured,
      status: configured ? 'ready' : 'not_configured',
      message: configured 
        ? 'Official SKS LIR template is configured and ready' 
        : 'Template configuration pending - reports will be created but not generated until configured'
    });
  } catch (error: any) {
    console.error('Get template config error:', error);
    return res.status(500).json({ error: 'Failed to get template configuration' });
  }
}
