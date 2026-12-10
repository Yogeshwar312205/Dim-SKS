import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';
import {
  analyzeEngineeringPage as requestEngineeringAnalysis,
  extractAllDimensionsFromPdf
} from './pdfServiceConnector';

const prisma = new PrismaClient();

export type EngineeringExtractionMode = 'auto' | 'vector' | 'non-vector' | 'ai';

type ExtractionItem = {
  extractionMode?: string;
  [key: string]: unknown;
};

export class EngineeringAnalysisServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = 'EngineeringAnalysisServiceError';
  }
}

function resolveDrawingPath(filePath: string): string | null {
  const candidates = [
    filePath,
    path.resolve(process.cwd(), filePath),
    path.resolve(process.cwd(), 'uploads', path.basename(filePath))
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) || null;
}

export async function analyzeSessionEngineeringPage(input: {
  inspectionSessionId: string;
  pageNumber: number;
  extractionMode: EngineeringExtractionMode;
}) {
  const session = await prisma.inspectionSession.findUnique({
    where: { id: input.inspectionSessionId },
    include: { drawing: true }
  });
  if (!session) {
    throw new EngineeringAnalysisServiceError('Inspection session not found', 404);
  }

  const drawingPath = resolveDrawingPath(session.drawing.filePath);
  if (!drawingPath) {
    throw new EngineeringAnalysisServiceError(
      'Drawing file not found on server disk',
      404
    );
  }

  const extracted = await extractAllDimensionsFromPdf(
    drawingPath,
    input.pageNumber,
    input.extractionMode
  );
  if (!extracted.success || !Array.isArray(extracted.items)) {
    throw new EngineeringAnalysisServiceError(
      extracted.error || 'Existing PDF extraction did not return usable results',
      502
    );
  }

  const items = extracted.items as ExtractionItem[];
  const vectorResults = items.filter(
    (item) => item.extractionMode === 'VECTOR_AUTOMATIC'
  );
  const ocrResults = items.filter(
    (item) => item.extractionMode === 'GLM_OCR_AUTOMATIC' || item.extractionMode === 'GEMINI_VISION_AI'
  );
  const fusedResults = items.filter(
    (item) => item.extractionMode === 'FUSED_VECTOR_OCR'
  );
  const drawingMetadata = {
    drawingName: session.drawing.name,
    drawingRevision: session.drawing.revision,
    partNumber: session.partNumber,
    partName: session.partName,
    pageCount: session.drawing.pageCount
  };
  const analysis = await requestEngineeringAnalysis({
    filePath: drawingPath,
    pageNumber: input.pageNumber,
    drawingMetadata,
    vectorResults,
    ocrResults,
    fusedResults
  });

  return {
    analysis: {
      ...analysis,
      extractionDiagnostics: extracted.diagnostics || null
    } as Record<string, unknown>,
    extractionInput: {
      inspectionSessionId: session.id,
      drawingId: session.drawingId,
      drawingMetadata,
      pageNumber: input.pageNumber,
      extractionMode: input.extractionMode,
      vectorResults,
      ocrResults,
      fusedResults,
      extractionDiagnostics: extracted.diagnostics || null
    }
  };
}
