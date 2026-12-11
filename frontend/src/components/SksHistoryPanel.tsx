import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Chip,
  Card,
  CardContent,
  CircularProgress,
  Alert,
  TextField,
  MenuItem,
  Stack,
  Divider
} from '@mui/material';
import {
  Timeline,
  TimelineItem,
  TimelineSeparator,
  TimelineConnector,
  TimelineContent,
  TimelineDot,
  TimelineOppositeContent
} from '@mui/lab';
import {
  CheckCircle,
  PictureAsPdf,
  AddCircle,
  Edit,
  Assessment,
  RateReview,
  Description,
  Group,
  FolderOpen
} from '@mui/icons-material';
import { format } from 'date-fns';
import api from '../services/api';

interface Actor {
  id: string;
  name: string;
  role: string;
}

interface HistoryEvent {
  id: string;
  timestamp: string;
  phase: string;
  actor: Actor;
  details: any;
}

interface HistoryData {
  sessionId: string;
  sessionName: string;
  partNumber: string;
  totalEvents: number;
  history: HistoryEvent[];
}

interface SksHistoryPanelProps {
  sessionId: string;
}

const phaseConfig: Record<string, { label: string; icon: React.ReactElement; color: string }> = {
  SESSION_CREATED: {
    label: 'Session Created',
    icon: <FolderOpen />,
    color: '#2196f3'
  },
  DRAWING_LINKED: {
    label: 'Drawing Linked',
    icon: <PictureAsPdf />,
    color: '#ff9800'
  },
  COLLABORATOR_ADDED: {
    label: 'Collaborator Added',
    icon: <Group />,
    color: '#9c27b0'
  },
  BALLOON_CREATED: {
    label: 'Balloon Created',
    icon: <AddCircle />,
    color: '#4caf50'
  },
  MEASUREMENT_RECORDED: {
    label: 'Measurement Recorded',
    icon: <Edit />,
    color: '#00bcd4'
  },
  ENGINEERING_ANALYSIS: {
    label: 'Engineering Analysis',
    icon: <Assessment />,
    color: '#f44336'
  },
  CANDIDATES_GENERATED: {
    label: 'Candidates Generated',
    icon: <CheckCircle />,
    color: '#8bc34a'
  },
  ANALYSIS_REVIEWED: {
    label: 'Analysis Reviewed',
    icon: <RateReview />,
    color: '#ff5722'
  },
  REPORT_GENERATED: {
    label: 'Report Generated',
    icon: <Description />,
    color: '#607d8b'
  }
};

export default function SksHistoryPanel({ sessionId }: SksHistoryPanelProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [historyData, setHistoryData] = useState<HistoryData | null>(null);
  const [filterPhase, setFilterPhase] = useState<string>('ALL');
  const [filterActor, setFilterActor] = useState<string>('ALL');

  useEffect(() => {
    fetchHistory();
  }, [sessionId]);

  const fetchHistory = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get(`/sks/history/session/${sessionId}`);
      setHistoryData(response.data);
    } catch (err: any) {
      console.error('Failed to fetch history:', err);
      setError(err.response?.data?.error || 'Failed to load history');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ m: 2 }}>
        {error}
      </Alert>
    );
  }

  if (!historyData || historyData.history.length === 0) {
    return (
      <Alert severity="info" sx={{ m: 2 }}>
        No history events found for this session.
      </Alert>
    );
  }

  // Extract unique phases and actors for filtering
  const uniquePhases = Array.from(new Set(historyData.history.map(e => e.phase)));
  const uniqueActors = Array.from(
    new Map(historyData.history.map(e => [e.actor.id, e.actor])).values()
  );

  // Apply filters
  const filteredHistory = historyData.history.filter(event => {
    if (filterPhase !== 'ALL' && event.phase !== filterPhase) return false;
    if (filterActor !== 'ALL' && event.actor.id !== filterActor) return false;
    return true;
  });

  const renderEventDetails = (event: HistoryEvent) => {
    const { phase, details } = event;

    switch (phase) {
      case 'SESSION_CREATED':
        return (
          <>
            <Typography variant="body2" color="text.secondary">
              <strong>Part:</strong> {details.partNumber} - {details.partName}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              <strong>Batch:</strong> {details.batchNumber}
            </Typography>
            <Chip label={details.status} size="small" sx={{ mt: 0.5 }} />
          </>
        );

      case 'DRAWING_LINKED':
        return (
          <>
            <Typography variant="body2" color="text.secondary">
              <strong>Drawing:</strong> {details.drawingName}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              <strong>Pages:</strong> {details.pageCount} | <strong>Revision:</strong> {details.revision}
            </Typography>
          </>
        );

      case 'COLLABORATOR_ADDED':
        return (
          <>
            <Typography variant="body2" color="text.secondary">
              <strong>Name:</strong> {details.collaboratorName}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              <strong>Role:</strong> {details.collaboratorRole}
            </Typography>
          </>
        );

      case 'BALLOON_CREATED':
        return (
          <>
            <Typography variant="body2" color="text.secondary">
              <strong>Balloon #:</strong> {details.balloonNumber}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              <strong>Page:</strong> {details.pageNumber} | <strong>Position:</strong> ({details.coordinates.x.toFixed(2)}, {details.coordinates.y.toFixed(2)})
            </Typography>
          </>
        );

      case 'MEASUREMENT_RECORDED':
        return (
          <>
            <Typography variant="body2" color="text.secondary">
              <strong>Balloons:</strong> {details.balloons.join(', ')}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              <strong>Mode:</strong> {details.extractionMode} | <strong>Count:</strong> {details.count}
            </Typography>
          </>
        );

      case 'ENGINEERING_ANALYSIS':
        return (
          <>
            <Typography variant="body2" color="text.secondary">
              <strong>Page:</strong> {details.pageNumber}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              <strong>Extraction Mode:</strong> {details.extractionMode}
            </Typography>
            <Chip label={details.status} size="small" color="success" sx={{ mt: 0.5 }} />
          </>
        );

      case 'CANDIDATES_GENERATED':
        return (
          <>
            <Typography variant="body2" color="text.secondary">
              <strong>Total Candidates:</strong> {details.candidateCount}
            </Typography>
            {details.topCandidates && details.topCandidates.length > 0 && (
              <Box sx={{ mt: 1 }}>
                <Typography variant="caption" color="text.secondary">
                  Top Candidates:
                </Typography>
                {details.topCandidates.map((c: any, idx: number) => (
                  <Typography key={idx} variant="caption" sx={{ display: 'block' }} color="text.secondary">
                    • {c.parameterName}: {c.value} {c.unit} (confidence: {(c.confidence * 100).toFixed(0)}%)
                  </Typography>
                ))}
              </Box>
            )}
          </>
        );

      case 'ANALYSIS_REVIEWED':
        return (
          <>
            <Typography variant="body2" color="text.secondary">
              <strong>Parameter:</strong> {details.parameterName}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              <strong>Original:</strong> {details.originalText}
            </Typography>
            <Chip 
              label={details.decision} 
              size="small" 
              color={details.decision === 'APPROVED' ? 'success' : 'warning'} 
              sx={{ mt: 0.5 }} 
            />
            {details.correction && (
              <Typography variant="caption" sx={{ display: 'block', mt: 0.5 }} color="text.secondary">
                <strong>Correction:</strong> {details.correction}
              </Typography>
            )}
            {details.comment && (
              <Typography variant="caption" sx={{ display: 'block' }} color="text.secondary">
                <strong>Comment:</strong> {details.comment}
              </Typography>
            )}
          </>
        );

      case 'REPORT_GENERATED':
        return (
          <>
            <Typography variant="body2" color="text.secondary">
              <strong>Type:</strong> {details.reportType}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ wordBreak: 'break-all' }}>
              <strong>Path:</strong> {details.filePath}
            </Typography>
          </>
        );

      default:
        return (
          <Typography variant="body2" color="text.secondary">
            {JSON.stringify(details)}
          </Typography>
        );
    }
  };

  return (
    <Box sx={{ p: 2 }}>
      <Paper sx={{ p: 2, mb: 2 }}>
        <Typography variant="h5" gutterBottom>
          SKS Inspection History
        </Typography>
        <Typography variant="body2" color="text.secondary">
          <strong>Session:</strong> {historyData.sessionName} | <strong>Part:</strong> {historyData.partNumber}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          <strong>Total Events:</strong> {historyData.totalEvents} | <strong>Filtered:</strong> {filteredHistory.length}
        </Typography>

        <Divider sx={{ my: 2 }} />

        <Stack direction="row" spacing={2}>
          <TextField
            select
            label="Filter by Phase"
            value={filterPhase}
            onChange={(e) => setFilterPhase(e.target.value)}
            sx={{ minWidth: 200 }}
            size="small"
          >
            <MenuItem value="ALL">All Phases</MenuItem>
            {uniquePhases.map(phase => (
              <MenuItem key={phase} value={phase}>
                {phaseConfig[phase]?.label || phase}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            select
            label="Filter by Actor"
            value={filterActor}
            onChange={(e) => setFilterActor(e.target.value)}
            sx={{ minWidth: 200 }}
            size="small"
          >
            <MenuItem value="ALL">All Users</MenuItem>
            {uniqueActors.map(actor => (
              <MenuItem key={actor.id} value={actor.id}>
                {actor.name} ({actor.role})
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </Paper>

      <Timeline position="alternate">
        {filteredHistory.map((event, index) => {
          const config = phaseConfig[event.phase] || {
            label: event.phase,
            icon: <CheckCircle />,
            color: '#757575'
          };

          return (
            <TimelineItem key={event.id}>
              <TimelineOppositeContent color="text.secondary">
                <Typography variant="caption" sx={{ display: 'block' }}>
                  {format(new Date(event.timestamp), 'PPpp')}
                </Typography>
                <Chip
                  label={event.actor.name}
                  size="small"
                  sx={{ mt: 0.5 }}
                  variant="outlined"
                />
              </TimelineOppositeContent>

              <TimelineSeparator>
                <TimelineDot sx={{ bgcolor: config.color }}>
                  {config.icon}
                </TimelineDot>
                {index < filteredHistory.length - 1 && <TimelineConnector />}
              </TimelineSeparator>

              <TimelineContent>
                <Card elevation={2}>
                  <CardContent>
                    <Typography variant="h6" component="div" gutterBottom>
                      {config.label}
                    </Typography>
                    {renderEventDetails(event)}
                  </CardContent>
                </Card>
              </TimelineContent>
            </TimelineItem>
          );
        })}
      </Timeline>
    </Box>
  );
}
