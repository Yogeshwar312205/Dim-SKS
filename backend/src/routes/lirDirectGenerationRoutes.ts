/**
 * Direct LIR Generation Routes (No Database Storage)
 * 
 * Generate PDF and Excel reports directly from form data without database validation
 */

import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateToken } from '../middleware/authMiddleware';
import { LirPdfGenerator } from '../services/lirPdfGenerator';
import { LirExcelGenerator } from '../services/lirExcelGenerator';

const router = Router();
const prisma = new PrismaClient();

/**
 * POST /api/sks/lir-direct/generate-pdf
 * Generate PDF directly from form data + analysis run data
 */
router.post('/generate-pdf', authenticateToken, async (req: any, res) => {
  try {
    const {
      analysisRunId,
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

    // Only fetch analysis run data (no validation, just get the data)
    const analysisRun = await prisma.engineeringAnalysisRun.findUnique({
      where: { id: analysisRunId },
      include: {
        candidates: {
          where: { isDeleted: false },
          orderBy: { candidateIndex: 'asc' }
        }
      }
    });

    if (!analysisRun) {
      return res.status(404).json({ 
        error: 'Analysis run not found',
        message: 'Please provide a valid analysis run ID'
      });
    }

    // Prepare PDF data (use form values directly, no validation)
    const pdfData = {
      reportNumber: reportNumber || 'LIR-DRAFT',
      inspectionDate: inspectionDate ? new Date(inspectionDate) : new Date(),
      customerName: customerName || '-',
      partDescription: partDescription || '-',
      partNumber: partNumber || '-',
      lotBatchNumber: lotBatchNumber || '-',
      sksDrawingNumber: sksDrawingNumber || '-',
      sksDrawingRevision: sksDrawingRevision || '-',
      customerDrawingRevision: customerDrawingRevision || '-',
      inspectorName: inspectorName || '-',
      engineerName: engineerName || '-',
      characteristics: analysisRun.candidates.map((candidate, index) => ({
        serialNumber: index + 1,
        parameterName: candidate.normalizedParameterName || 'Unknown',
        specificationMin: candidate.specificationMin,
        specificationMax: candidate.specificationMax,
        nominalValue: candidate.nominalValue,
        toleranceType: candidate.toleranceType,
        mmr: candidate.mmr,
        observation1: candidate.observation1,
        observation2: candidate.observation2,
        observation3: candidate.observation3,
        observation4: candidate.observation4,
        observation5: candidate.observation5,
        evaluationStatus: candidate.evaluationStatus || 'PENDING',
        engineerApprovalStatus: candidate.engineerApprovalStatus || 'PENDING'
      }))
    };

    // Generate PDF
    const generator = new LirPdfGenerator();
    const pdfBuffer = await generator.generate(pdfData);

    // Set response headers
    const filename = `LIR_${reportNumber || 'DRAFT'}_${new Date().getTime()}.pdf`;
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
 * POST /api/sks/lir-direct/generate-excel
 * Generate Excel directly from form data + analysis run data
 */
router.post('/generate-excel', authenticateToken, async (req: any, res) => {
  try {
    const {
      analysisRunId,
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

    // Only fetch analysis run data (no validation, just get the data)
    const analysisRun = await prisma.engineeringAnalysisRun.findUnique({
      where: { id: analysisRunId },
      include: {
        candidates: {
          where: { isDeleted: false },
          orderBy: { candidateIndex: 'asc' }
        }
      }
    });

    if (!analysisRun) {
      return res.status(404).json({ 
        error: 'Analysis run not found',
        message: 'Please provide a valid analysis run ID'
      });
    }

    // Prepare Excel data (use form values directly, no validation)
    const excelData = {
      reportNumber: reportNumber || 'LIR-DRAFT',
      inspectionDate: inspectionDate ? new Date(inspectionDate) : new Date(),
      customerName: customerName || '-',
      partDescription: partDescription || '-',
      partNumber: partNumber || '-',
      lotBatchNumber: lotBatchNumber || '-',
      sksDrawingNumber: sksDrawingNumber || '-',
      sksDrawingRevision: sksDrawingRevision || '-',
      customerDrawingRevision: customerDrawingRevision || '-',
      inspectorName: inspectorName || '-',
      engineerName: engineerName || '-',
      createdAt: new Date(),
      updatedAt: new Date(),
      characteristics: analysisRun.candidates.map((candidate, index) => ({
        serialNumber: index + 1,
        parameterName: candidate.normalizedParameterName || 'Unknown',
        originalDimensionText: candidate.originalDimensionText || '',
        specificationMin: candidate.specificationMin,
        specificationMax: candidate.specificationMax,
        nominalValue: candidate.nominalValue,
        toleranceType: candidate.toleranceType,
        unit: candidate.unit,
        mmr: candidate.mmr,
        observation1: candidate.observation1,
        observation2: candidate.observation2,
        observation3: candidate.observation3,
        observation4: candidate.observation4,
        observation5: candidate.observation5,
        evaluationStatus: candidate.evaluationStatus || 'PENDING',
        engineerApprovalStatus: candidate.engineerApprovalStatus || 'PENDING',
        engineerComment: candidate.engineerComment,
        engineerApprovedAt: candidate.engineerApprovedAt,
        confidence: candidate.confidence
      }))
    };

    // Generate Excel
    const generator = new LirExcelGenerator();
    const excelBuffer = await generator.generate(excelData);

    // Set response headers
    const filename = `LIR_${reportNumber || 'DRAFT'}_${new Date().getTime()}.xlsx`;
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
