import { Response } from 'express';
import { AuthRequest } from '../middleware/authMiddleware';
import {
  analyzeSessionEngineeringPage,
  EngineeringAnalysisServiceError,
  EngineeringExtractionMode
} from '../services/engineeringAnalysisService';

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

    const result = await analyzeSessionEngineeringPage({
      inspectionSessionId,
      pageNumber,
      extractionMode: extractionMode as EngineeringExtractionMode
    });

    return res.json(result.analysis);
  } catch (error: any) {
    if (error instanceof EngineeringAnalysisServiceError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Engineering analysis error:', error);
    return res.status(500).json({
      error: error?.message || 'Failed to analyze engineering drawing'
    });
  }
}
