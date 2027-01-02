import express from 'express';
import cors from 'cors';
import path from 'path';
import authRoutes from './routes/authRoutes';
import drawingRoutes from './routes/drawingRoutes';
import inspectionRoutes from './routes/inspectionRoutes';
import balloonRoutes from './routes/balloonRoutes';
import measurementRoutes from './routes/measurementRoutes';
import reportRoutes from './routes/reportRoutes';
import engineeringAnalysisRoutes from './routes/engineeringAnalysisRoutes';
import sksWorkspaceRoutes from './routes/sksWorkspaceRoutes';
import sksHistoryRoutes from './routes/sksHistoryRoutes';
// Phase 3C: Characteristic Mapping
import characteristicSourceRoutes from './routes/characteristicSourceRoutes';
import characteristicRoutes from './routes/characteristicRoutes';
import characteristicMappingRoutes from './routes/characteristicMappingRoutes';
// Phase 3D/3E/3F
import inspectionPlanRoutes from './routes/inspectionPlanRoutes';
import inspectionExecutionRoutes from './routes/inspectionExecutionRoutes';
import sksLirReportRoutes from './routes/sksLirReportRoutes';
import sksManualAnnotations from './routes/sksManualAnnotations';
import sksInspectionSessionsRoutes from './routes/sksInspectionSessionsRoutes';
import lirReportRoutes from './routes/lirReportRoutes';
import lirDirectGenerationRoutes from './routes/lirDirectGenerationRoutes';

const app = express();

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Static file serving for uploads & reports
app.use('/uploads', express.static(path.resolve('uploads')));
app.use('/reports', express.static(path.resolve('reports')));

// Health Check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'backend-api', timestamp: new Date() });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/drawings', drawingRoutes);
app.use('/api/inspections', inspectionRoutes);
app.use('/api/balloons', balloonRoutes);
app.use('/api/measurements', measurementRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/engineering-analysis', engineeringAnalysisRoutes);
app.use('/api/sks/workspaces', sksWorkspaceRoutes);
app.use('/api/sks/history', sksHistoryRoutes);
// Phase 3C: Characteristic Mapping
app.use('/api/sks', characteristicSourceRoutes);
app.use('/api/sks', characteristicRoutes);
app.use('/api/sks', characteristicMappingRoutes);
// Phase 3D/3E/3F
app.use('/api/sks', inspectionPlanRoutes);
app.use('/api/sks', inspectionExecutionRoutes);
app.use('/api/sks', sksLirReportRoutes);
app.use('/api/sks/workspaces', sksManualAnnotations);
app.use('/api/sks-inspection-sessions', sksInspectionSessionsRoutes);
app.use('/api/sks/lir-reports', lirReportRoutes);
app.use('/api/sks/lir-direct', lirDirectGenerationRoutes);

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled Server Error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error'
  });
});

export default app;
