/**
 * Layout Inspection Report (LIR) API Routes
 * 
 * Endpoints for generating PDF and Excel LIR reports
 */

import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateToken } from '../middleware/authMiddleware';
import { LirPdfGenerator } from '../services/lirPdfGenerator';
import { LirExcelGenerator } from '../services/lirExcelGenerator';

const router = Router();
const prisma = new PrismaClient();

/**
 * POST /api/sks/lir-reports/create
 * Create a new LIR report from engineering analysis run
 */
router.post('/create', authenticateToken, async (req: any, res) => {
  try {
    const {
      analysisRunId,
      workspaceId,
      reportNumber,
      inspectionDate,
      customerName,
      partDescription,
      partNumber,
      lotBatchNumber,
      sksDrawingNumber,
      sksDrawingRevision,
      customerDrawingRevision,
      inspectorName,
      engineerName
    } = req.body;

    // Validate required fields
    if (!analysisRunId || !workspaceId || !reportNumber) {
      return res.status(400).json({ 
        error: 'Missing required fields: analysisRunId, workspaceId, reportNumber' 
      });
    }

    // Validate user is authenticated
    if (!req.user || !req.user.id) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    // Get analysis run with candidates and workspace
    const analysisRun = await prisma.engineeringAnalysisRun.findUnique({
      where: { id: analysisRunId },
      include: {
        workspace: true,
        candidates: {
          where: { isDeleted: false },
          orderBy: { candidateIndex: 'asc' }
        }
      }
    });

    if (!analysisRun) {
      return res.status(404).json({ error: 'Analysis run not found' });
    }

    // Verify workspace exists
    const workspace = await prisma.sksWorkspace.findUnique({
      where: { id: workspaceId }
    });

    if (!workspace) {
      return res.status(404).json({ 
        error: 'Workspace not found',
        details: `Workspace ID ${workspaceId} does not exist`
      });
    }

    // Verify user exists
    const user = await prisma.user.findUnique({
      where: { id: req.user.id }
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Count characteristics by status
    const candidates = analysisRun.candidates;
    const summary = {
      totalCharacteristics: candidates.length,
      okCount: candidates.filter(c => c.evaluationStatus === 'OK').length,
      notOkCount: candidates.filter(c => c.evaluationStatus === 'NOT_OK').length,
      partialCount: candidates.filter(c => c.evaluationStatus === 'PARTIAL').length,
      pendingCount: candidates.filter(c => c.evaluationStatus === 'PENDING').length,
      approvedCount: candidates.filter(c => c.engineerApprovalStatus === 'APPROVED').length,
      rejectedCount: candidates.filter(c => c.engineerApprovalStatus === 'REJECTED').length,
      pendingApprovalCount: candidates.filter(c => c.engineerApprovalStatus === 'PENDING').length
    };

    // Log what we're about to create
    console.log('[LIR] Creating report with:', {
      sksWorkspaceId: workspaceId,
      analysisRunId: analysisRunId,
      reportNumber,
      inspectorId: req.user.id,
      engineerId: req.user.id,
      workspaceExists: !!workspace,
      analysisRunExists: !!analysisRun,
      userExists: !!user
    });

    // Create LIR report
    const report = await prisma.layoutInspectionReport.create({
      data: {
        sksWorkspaceId: workspaceId,
        analysisRunId: analysisRunId,
        reportNumber,
        inspectionDate: new Date(inspectionDate),
        customerName,
        partDescription,
        partNumber,
        lotBatchNumber,
        sksDrawingNumber,
        sksDrawingRevision,
        customerDrawingRevision: customerDrawingRevision || null,
        inspectorId: req.user.id, // Current user as inspector
        engineerId: req.user.id, // Current user as engineer (can be updated later)
        approvalStatus: 'DRAFT',
        metadata: JSON.stringify({
          inspectorName,
          engineerName,
          createdBy: req.user.name,
          createdByEmail: req.user.email
        })
      }
    });

    // Link all candidates to this report
    const characteristicLinks = candidates.map((candidate, index) => ({
      reportId: report.id,
      candidateId: candidate.id,
      serialNumber: index + 1,
      includeInReport: true
    }));

    await prisma.layoutInspectionReportCharacteristic.createMany({
      data: characteristicLinks
    });

    return res.json({
      success: true,
      report: {
        ...report,
        metadata: report.metadata ? JSON.parse(report.metadata as string) : null
      },
      summary
    });
  } catch (error) {
    console.error('Error creating LIR report:', error);
    return res.status(500).json({
      error: 'Failed to create LIR report',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET /api/sks/lir-reports/workspace/:workspaceId
 * Get all LIR reports for a workspace
 */
router.get('/workspace/:workspaceId', authenticateToken, async (req: any, res) => {
  try {
    const { workspaceId } = req.params;

    const reports = await prisma.layoutInspectionReport.findMany({
      where: { sksWorkspaceId: workspaceId },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { characteristics: true }
        }
      }
    });

    return res.json({
      success: true,
      reports: reports.map(report => ({
        ...report,
        characteristicCount: report._count.characteristics,
        metadata: report.metadata ? JSON.parse(report.metadata) : null
      }))
    });
  } catch (error) {
    console.error('Error fetching LIR reports:', error);
    return res.status(500).json({
      error: 'Failed to fetch LIR reports',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET /api/sks/lir-reports/:reportId
 * Get a single LIR report with all characteristics
 */
router.get('/:reportId', authenticateToken, async (req: any, res) => {
  try {
    const { reportId } = req.params;

    const report = await prisma.layoutInspectionReport.findUnique({
      where: { id: reportId },
      include: {
        characteristics: {
          include: {
            candidate: true
          },
          orderBy: { serialNumber: 'asc' }
        },
        inspector: {
          select: { id: true, name: true, email: true }
        },
        engineer: {
          select: { id: true, name: true, email: true }
        }
      }
    });

    if (!report) {
      return res.status(404).json({ error: 'LIR report not found' });
    }

    return res.json({
      success: true,
      report: {
        ...report,
        metadata: report.metadata ? JSON.parse(report.metadata) : null,
        characteristics: report.characteristics.map(char => ({
          ...char,
          candidate: {
            ...char.candidate,
            location: char.candidate.location ? JSON.parse(char.candidate.location as string) : null,
            metadata: char.candidate.metadata ? JSON.parse(char.candidate.metadata as string) : null
          }
        }))
      }
    });
  } catch (error) {
    console.error('Error fetching LIR report:', error);
    return res.status(500).json({
      error: 'Failed to fetch LIR report',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET /api/sks/lir-reports/:reportId/pdf
 * Generate and download PDF report
 */
router.get('/:reportId/pdf', authenticateToken, async (req: any, res) => {
  try {
    const { reportId } = req.params;

    // Fetch report with all characteristics
    const report = await prisma.layoutInspectionReport.findUnique({
      where: { id: reportId },
      include: {
        characteristics: {
          include: {
            candidate: true
          },
          orderBy: { serialNumber: 'asc' }
        },
        inspector: {
          select: { name: true }
        },
        engineer: {
          select: { name: true }
        }
      }
    });

    if (!report) {
      return res.status(404).json({ error: 'LIR report not found' });
    }

    // Parse metadata
    const metadata = report.metadata ? JSON.parse(report.metadata as string) : {};

    // Prepare data for PDF generator
    const pdfData = {
      reportNumber: report.reportNumber,
      inspectionDate: report.inspectionDate,
      customerName: report.customerName,
      partDescription: report.partDescription,
      partNumber: report.partNumber,
      lotBatchNumber: report.lotBatchNumber,
      sksDrawingNumber: report.sksDrawingNumber,
      sksDrawingRevision: report.sksDrawingRevision,
      customerDrawingRevision: report.customerDrawingRevision,
      inspectorName: metadata.inspectorName || report.inspector?.name || 'Unknown',
      engineerName: metadata.engineerName || report.engineer?.name || 'Unknown',
      characteristics: report.characteristics.map(char => ({
        serialNumber: char.serialNumber,
        parameterName: char.candidate.normalizedParameterName || 'Unknown',
        specificationMin: char.candidate.specificationMin,
        specificationMax: char.candidate.specificationMax,
        nominalValue: char.candidate.nominalValue,
        toleranceType: char.candidate.toleranceType,
        mmr: char.candidate.mmr,
        observation1: char.candidate.observation1,
        observation2: char.candidate.observation2,
        observation3: char.candidate.observation3,
        observation4: char.candidate.observation4,
        observation5: char.candidate.observation5,
        evaluationStatus: char.candidate.evaluationStatus || 'PENDING',
        engineerApprovalStatus: char.candidate.engineerApprovalStatus || 'PENDING'
      }))
    };

    // Generate PDF
    const generator = new LirPdfGenerator();
    const pdfBuffer = await generator.generate(pdfData);

    // Set response headers
    const filename = `LIR_${report.reportNumber}_${new Date().getTime()}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);

    // Send PDF
    return res.send(pdfBuffer);
  } catch (error) {
    console.error('Error generating PDF:', error);
    return res.status(500).json({
      error: 'Failed to generate PDF',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET /api/sks/lir-reports/:reportId/excel
 * Generate and download Excel report
 */
router.get('/:reportId/excel', authenticateToken, async (req: any, res) => {
  try {
    const { reportId } = req.params;

    // Fetch report with all characteristics
    const report = await prisma.layoutInspectionReport.findUnique({
      where: { id: reportId },
      include: {
        characteristics: {
          include: {
            candidate: true
          },
          orderBy: { serialNumber: 'asc' }
        },
        inspector: {
          select: { name: true }
        },
        engineer: {
          select: { name: true }
        }
      }
    });

    if (!report) {
      return res.status(404).json({ error: 'LIR report not found' });
    }

    // Parse metadata
    const metadata = report.metadata ? JSON.parse(report.metadata as string) : {};

    // Prepare data for Excel generator
    const excelData = {
      reportNumber: report.reportNumber,
      inspectionDate: report.inspectionDate,
      customerName: report.customerName,
      partDescription: report.partDescription,
      partNumber: report.partNumber,
      lotBatchNumber: report.lotBatchNumber,
      sksDrawingNumber: report.sksDrawingNumber,
      sksDrawingRevision: report.sksDrawingRevision,
      customerDrawingRevision: report.customerDrawingRevision,
      inspectorName: metadata.inspectorName || report.inspector?.name || 'Unknown',
      engineerName: metadata.engineerName || report.engineer?.name || 'Unknown',
      createdAt: report.createdAt,
      updatedAt: report.updatedAt,
      characteristics: report.characteristics.map(char => ({
        serialNumber: char.serialNumber,
        parameterName: char.candidate.normalizedParameterName || 'Unknown',
        originalDimensionText: char.candidate.originalDimensionText || '',
        specificationMin: char.candidate.specificationMin,
        specificationMax: char.candidate.specificationMax,
        nominalValue: char.candidate.nominalValue,
        toleranceType: char.candidate.toleranceType,
        unit: char.candidate.unit,
        mmr: char.candidate.mmr,
        observation1: char.candidate.observation1,
        observation2: char.candidate.observation2,
        observation3: char.candidate.observation3,
        observation4: char.candidate.observation4,
        observation5: char.candidate.observation5,
        evaluationStatus: char.candidate.evaluationStatus || 'PENDING',
        engineerApprovalStatus: char.candidate.engineerApprovalStatus || 'PENDING',
        engineerComment: char.candidate.engineerComment,
        engineerApprovedAt: char.candidate.engineerApprovedAt,
        confidence: char.candidate.confidence
      }))
    };

    // Generate Excel
    const generator = new LirExcelGenerator();
    const excelBuffer = await generator.generate(excelData);

    // Set response headers
    const filename = `LIR_${report.reportNumber}_${new Date().getTime()}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', excelBuffer.length);

    // Send Excel
    return res.send(excelBuffer);
  } catch (error) {
    console.error('Error generating Excel:', error);
    return res.status(500).json({
      error: 'Failed to generate Excel',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;
