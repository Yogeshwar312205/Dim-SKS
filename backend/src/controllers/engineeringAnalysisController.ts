import { Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthRequest } from '../middleware/authMiddleware';
import {
  analyzeEngineeringPage as requestEngineeringAnalysis,
  extractAllDimensionsFromPdf
} from '../services/pdfServiceConnector';
import path from 'path';
import fs from 'fs';

const prisma = new PrismaClient();

type ExtractionItem = {
  extractionMode?: string;
  [key: string]: unknown;
};

function resolveDrawingPath(filePath: string): string | null {
  const candidates = [
    filePath,
    path.resolve(process.cwd(), filePath),
    path.resolve(process.cwd(), 'uploads', path.basename(filePath))
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) || null;
}

export async function analyzeEngineeringPage(req: AuthRequest, res: Response) {
  try {
    const { inspectionSessionId, pageNumber = 1, extractionMode = 'auto' } = req.body;
    if (!inspectionSessionId) {
      return res.status(400).json({ error: 'inspectionSessionId is required' });
    }
    if (!Number.isInteger(pageNumber) || pageNumber < 1) {
      return res.status(400).json({ error: 'pageNumber must be a positive integer' });
    }
    if (!['auto', 'vector', 'non-vector', 'ai'].includes(extractionMode)) {
      return res.status(400).json({
        error: 'extractionMode must be auto, vector, non-vector, or ai'
      });
    }

    const session = await prisma.inspectionSession.findUnique({
      where: { id: inspectionSessionId },
      include: { drawing: true }
    });
    if (!session) {
      return res.status(404).json({ error: 'Inspection session not found' });
    }

    const drawingPath = resolveDrawingPath(session.drawing.filePath);
    if (!drawingPath) {
      return res.status(404).json({ error: 'Drawing file not found on server disk' });
    }

    const extracted = await extractAllDimensionsFromPdf(
      drawingPath,
      pageNumber,
      extractionMode
    );
    if (!extracted.success || !Array.isArray(extracted.items)) {
      return res.status(502).json({
        error: extracted.error || 'Existing PDF extraction did not return usable results'
      });
    }

    const items = extracted.items as ExtractionItem[];
    const vectorResults = items.filter(
      (item) => item.extractionMode === 'VECTOR_AUTOMATIC'
    );
    const ocrResults = items.filter(
      (item) => item.extractionMode === 'GLM_OCR_AUTOMATIC'
    );
    const fusedResults = items.filter(
      (item) => item.extractionMode === 'FUSED_VECTOR_OCR'
    );

    const analysis = await requestEngineeringAnalysis({
      filePath: drawingPath,
      pageNumber,
      drawingMetadata: {
        drawingName: session.drawing.name,
        drawingRevision: session.drawing.revision,
        partNumber: session.partNumber,
        partName: session.partName,
        pageCount: session.drawing.pageCount
      },
      vectorResults,
      ocrResults,
      fusedResults
    });

    return res.json({
      ...analysis,
      extractionDiagnostics: extracted.diagnostics || null
    });
  } catch (error: any) {
    console.error('Engineering analysis error:', error);
    return res.status(500).json({
      error: error?.message || 'Failed to analyze engineering drawing'
    });
  }
}
