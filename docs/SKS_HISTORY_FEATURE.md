# SKS Inspection History Feature

## Overview
The SKS History feature provides a comprehensive audit trail and activity timeline for all phases of an SKS inspection session. It tracks and displays all events chronologically with detailed information about who performed each action and when.

## Accessing the History

### Location
The History section is accessible from the **SKS Inspection Workspace** page:

1. Navigate to the SKS Workspace (usually at `/sks-workspace`)
2. Start or select an inspection session
3. Click on the **History** tab in the navigation bar
4. The history timeline will display all events for the current session

### Navigation
The History tab is the 6th tab in the workspace navigation, located after:
- Step 1: Engineering Analysis
- Step 2: Characteristic Mapping
- Step 3: Inspection Plan
- Step 4: Inspection Entry
- Step 5: SKS LIR Report
- **Step 6: History** ← New tab

## Tracked Phases

The history feature tracks the following inspection phases:

### 1. Session Created
- Initial creation of the inspection session
- **Details:** Part number, part name, batch number, session status

### 2. Drawing Linked
- Association of a drawing file with the session
- **Details:** Drawing name, file path, page count, revision

### 3. Collaborator Added
- When users are added to the inspection session
- **Details:** Collaborator name, role, access level

### 4. Balloon Created
- Each balloon added to the drawing for dimension marking
- **Details:** Balloon number, page number, coordinates (x, y)

### 5. Measurement Recorded
- When dimensions are extracted or manually entered
- **Details:** Balloon numbers affected, extraction mode (AI/OCR/Manual), count

### 6. Engineering Analysis
- When AI analysis is run on a drawing page
- **Details:** Page number, extraction mode, status

### 7. Candidates Generated
- AI-extracted engineering characteristics
- **Details:** Total candidate count, top 3 candidates with confidence scores

### 8. Analysis Reviewed
- Engineer review of AI-extracted characteristics
- **Details:** Decision (approved/rejected), parameter name, corrections, comments

### 9. Report Generated
- When inspection reports are created
- **Details:** Report type (Excel/PDF), file path

## Features

### Timeline View
- **Chronological Display:** All events shown in order from oldest to newest
- **Alternating Layout:** Events alternate between left and right for easy reading
- **Visual Icons:** Each phase has a unique icon and color for quick identification
- **Actor Information:** Shows who performed each action with their name and role

### Filtering
Two filter options are available at the top of the history:

1. **Filter by Phase**
   - Select specific event types to view (e.g., only "Engineering Analysis" events)
   - Default: "All Phases"

2. **Filter by Actor**
   - Select specific users to see only their actions
   - Shows user name and role in dropdown
   - Default: "All Users"

### Event Details
Each timeline event card shows:
- **Timestamp:** Exact date and time of the event
- **Actor:** User who performed the action (name displayed as a chip)
- **Phase Label:** Clear description of the event type
- **Phase-Specific Details:** Relevant information based on event type

### Statistics
The header shows:
- Session name and part number
- Total number of events
- Number of filtered events (when filters are active)

## API Endpoints

### Backend Routes
The history feature is powered by two API endpoints:

#### 1. Get Session History
```
GET /api/sks/history/session/:sessionId
```
Returns complete history for a specific inspection session.

**Response:**
```json
{
  "sessionId": "uuid",
  "sessionName": "Session name",
  "partNumber": "Part-123",
  "totalEvents": 42,
  "history": [
    {
      "id": "event-id",
      "timestamp": "2024-01-15T10:30:00Z",
      "phase": "SESSION_CREATED",
      "actor": {
        "id": "user-id",
        "name": "John Doe",
        "role": "INSPECTOR"
      },
      "details": { /* phase-specific data */ }
    }
  ]
}
```

#### 2. Get Workspace History
```
GET /api/sks/history/workspace/:workspaceId
```
Returns history for a workspace (redirects to session history since workspace is 1:1 with session).

### Authentication
Both endpoints require authentication. Include the JWT token in the Authorization header:
```
Authorization: Bearer <your-jwt-token>
```

## Implementation Details

### Backend
- **Controller:** `backend/src/controllers/sksHistoryController.ts`
- **Routes:** `backend/src/routes/sksHistoryRoutes.ts`
- **Database:** Queries multiple tables (InspectionSession, Balloon, Measurement, EngineeringAnalysisRun, etc.)

### Frontend
- **Component:** `frontend/src/components/SksHistoryPanel.tsx`
- **Page Integration:** `frontend/src/pages/SksWorkspace.tsx`
- **Navigation:** `frontend/src/components/Sks/SksWorkspaceNavigation.tsx`
- **Types:** `frontend/src/types/sksInspection.ts`

### Dependencies
- **Material-UI:** Timeline, Cards, Chips, and other UI components
- **date-fns:** Date formatting (`format(date, 'PPpp')`)
- **lucide-react:** History icon for navigation tab

## Color Coding

Each phase has a unique color for visual identification:

| Phase | Color | Hex Code |
|-------|-------|----------|
| Session Created | Blue | #2196f3 |
| Drawing Linked | Orange | #ff9800 |
| Collaborator Added | Purple | #9c27b0 |
| Balloon Created | Green | #4caf50 |
| Measurement Recorded | Cyan | #00bcd4 |
| Engineering Analysis | Red | #f44336 |
| Candidates Generated | Light Green | #8bc34a |
| Analysis Reviewed | Deep Orange | #ff5722 |
| Report Generated | Blue Grey | #607d8b |

## Usage Example

1. **Start an inspection session** in SKS Workspace
2. **Upload a drawing** and create balloons
3. **Run engineering analysis** to extract dimensions
4. **Review and approve** AI-extracted characteristics
5. **Navigate to History tab** to see complete audit trail
6. **Filter by "Engineering Analysis"** to see only AI analysis events
7. **Filter by specific engineer** to track their review decisions

## Benefits

- **Full Audit Trail:** Complete record of all actions in the inspection
- **Accountability:** Clear attribution of who did what and when
- **Troubleshooting:** Easy to identify when issues occurred
- **Compliance:** Demonstrates proper inspection procedures were followed
- **Training:** New users can learn workflow by reviewing history
- **Quality Control:** Supervisors can review team activities

## Future Enhancements

Potential improvements for future versions:
- Export history to CSV/Excel
- Date range filtering
- Search functionality for specific events or keywords
- Comparison between multiple sessions
- Email notifications for specific events
- Undo/rollback functionality for certain actions
- Comments/notes on history events
- Bookmarking important events
