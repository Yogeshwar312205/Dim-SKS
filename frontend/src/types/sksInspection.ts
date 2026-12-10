import { Drawing } from './drawing';
import { InspectionSession } from './inspection';

export type SksWorkspaceSection =
  | 'engineering-analysis'
  | 'characteristic-mapping'
  | 'inspection-plan'
  | 'inspection-entry'
  | 'lir-report';

export interface SksSessionStartRequest {
  drawingId: string;
  name: string;
  partNumber: string;
  partName: string;
  revision: string;
  batchNumber: string;
}

export type SksWorkspaceSession = InspectionSession & {
  drawing: Drawing;
};
