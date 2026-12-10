import { Router } from 'express';
import { authenticateToken } from '../middleware/authMiddleware';
import { analyzeEngineeringPage } from '../controllers/engineeringAnalysisController';

const router = Router();

router.use(authenticateToken);
router.post('/', analyzeEngineeringPage);

export default router;
