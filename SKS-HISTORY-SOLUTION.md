# SKS Inspection Section - Past Analysis History Solution

## Your Question
"Later if I want to see the same thing that I have done in previous section, basically I want past analysis, how do I get this information? Currently there is no section to store history of SKS inspection section."

## Answer: History Feature Already Exists!

Good news! **The SKS inspection section ALREADY has a comprehensive history feature** that tracks all past activities including Engineering Analysis runs, reviews, corrections, and all other actions.

---

## How to Access History in SKS Section

### Step 1: Navigate to SKS Workspace
1. Click on **"SKS Workspace"** from the main navigation menu
2. Select or create an inspection session

### Step 2: Open History Tab
1. In the SKS workspace navigation, look for the **"History"** tab
2. Click on **"History"** tab
3. The complete timeline of all activities will be displayed

---

## What Information Does History Store?

The history panel tracks **ALL activities** chronologically:

### 1. **Session Management**
- ✅ Session creation (who, when, part details)
- ✅ Drawing linked to session
- ✅ Collaborators added
- ✅ Session status changes

### 2. **Inspection Section (Balloons & Measurements)**
- ✅ Balloons created (which page, coordinates)
- ✅ Measurements recorded
- ✅ Measurements updated

### 3. **Engineering Analysis (Your Main Interest)**
- ✅ **Analysis runs initiated** (which page, extraction mode, timestamp)
- ✅ **Candidates generated** (how many dimensions detected)
- ✅ **Reviews submitted** (Accept/Correct/Reject decisions)
- ✅ **Corrections made** (what values were changed, by whom)
- ✅ **Manual annotations added**

### 4. **Advanced Features**
- ✅ Characteristic mappings created
- ✅ Inspection plans generated
- ✅ Inspection execution runs
- ✅ LIR reports generated

---

## Technical Details (Backend)

### Database Storage
All history is **automatically stored** in the database:

```
EngineeringAnalysisRun
├── id, timestamp, pageNumber, extractionMode
├── initiatedBy (user who ran analysis)
├── candidates[] (all detected dimensions)
└── createdAt (when analysis was run)

EngineeringAnalysisCandidate
├── All dimension data (text, parameter, value, unit)
├── Position data (where it was found)
├── Source type (AI or MANUAL)
├── reviews[] (all Accept/Correct/Reject actions)
└── Soft delete support (deleted items preserved)

EngineeringAnalysisReview
├── decision (ACCEPT/CORRECT/REJECT)
├── correction (corrected values if any)
├── reviewer (who made the decision)
├── sequence (order of reviews)
└── createdAt (timestamp)
```

**Key Point:** Every analysis run, every candidate, every review is **permanently stored** in the database. Nothing is lost!

### API Endpoint
```
GET /api/sks/history/session/:sessionId
```

This endpoint returns:
- Complete timeline of all events
- Actor information (who did what)
- Detailed event data
- Chronologically sorted

---

## Example: Viewing Past Engineering Analysis

### Scenario
You ran engineering analysis on a drawing 2 weeks ago, made some corrections, and now want to see what you did.

### How to View It

**Option 1: Via History Tab (Recommended)**
1. Go to SKS Workspace
2. Select the inspection session
3. Click **"History"** tab
4. Filter by "Engineering Analysis" phase
5. You'll see:
   - When the analysis was run
   - Who initiated it
   - How many candidates were detected
   - All reviews (Accept/Correct/Reject)
   - All corrections made with before/after values

**Option 2: Via Engineering Analysis Panel**
1. Go to SKS Workspace
2. Select the inspection session
3. Click **"Engineering Analysis"** tab
4. All past analysis runs are listed
5. Click on any past run to see:
   - All detected dimensions
   - All reviews
   - All corrections
   - Interactive drawing view

---

## History Features

### 1. **Timeline View**
- Vertical timeline showing events chronologically
- Color-coded by event type
- Timestamps for each event
- Actor information (who performed action)

### 2. **Filtering**
- Filter by phase (Session, Drawing, Balloons, Engineering Analysis, etc.)
- Filter by actor (see what specific person did)
- Filter by date range (future enhancement)

### 3. **Event Details**
Each event shows:
- **Engineering Analysis:** Page number, extraction mode, candidates count
- **Candidates Generated:** How many, top confidence scores
- **Review Submitted:** Decision, parameter name, original text, comment
- **Report Generated:** Report number, file path, status

### 4. **Icons & Colors**
- 🔵 Blue: Session created
- 🟠 Orange: Drawing linked
- 🟣 Purple: Collaborators
- 🟢 Green: Balloons
- 🔵 Cyan: Measurements
- 🔴 Red: Engineering Analysis
- 🟢 Green: Candidates generated
- 🟡 Yellow: Reviews
- 📄 Gray: Reports

---

## What Data is Stored for Engineering Analysis?

### Analysis Run Information
```json
{
  "id": "run-uuid",
  "timestamp": "2024-01-15T10:30:00Z",
  "phase": "ENGINEERING_ANALYSIS",
  "actor": {
    "id": "user-uuid",
    "name": "John Engineer",
    "role": "ENGINEER"
  },
  "details": {
    "pageNumber": 1,
    "extractionMode": "GEMINI_VISION_PRO",
    "status": "COMPLETED"
  }
}
```

### Candidates Generated Event
```json
{
  "id": "candidates-uuid",
  "timestamp": "2024-01-15T10:30:05Z",
  "phase": "CANDIDATES_GENERATED",
  "actor": { "..." },
  "details": {
    "totalCandidates": 26,
    "pageNumber": 1,
    "topCandidates": [
      "diameter: 12.80 (98% confidence)",
      "thread_pitch: M10×1.5 (95% confidence)",
      "..."
    ]
  }
}
```

### Review Submitted Event
```json
{
  "id": "review-uuid",
  "timestamp": "2024-01-15T10:35:00Z",
  "phase": "ANALYSIS_REVIEWED",
  "actor": {
    "name": "John Engineer",
    "role": "ENGINEER"
  },
  "details": {
    "decision": "CORRECT",
    "parameterName": "diameter",
    "originalText": "Ø12.80 MAX.",
    "correctedValue": "12.00",
    "correctedUnit": "mm",
    "comment": "Drawing shows 12.00, not 12.80"
  }
}
```

---

## Accessing Specific Past Analysis Run

### Method 1: From History Tab
1. Navigate to SKS Workspace → History tab
2. Find the "Engineering Analysis" event
3. Click on it to see run details
4. See all candidates and reviews

### Method 2: From Engineering Analysis Tab
1. Navigate to SKS Workspace → Engineering Analysis tab
2. At the top, you'll see **"Past Analysis Runs"** section
3. Each run is listed with:
   - Run timestamp
   - Page number analyzed
   - Number of candidates detected
   - Status (Completed)
4. Click **"View Details"** or **"View on Drawing"** to see:
   - Interactive drawing with annotations
   - All detected dimensions
   - All reviews and corrections

### Method 3: Direct API Access (For Developers)
```javascript
// Get all analysis runs for a session
GET /api/sks/workspaces/session/:sessionId/analysis-runs

// Get specific run details
GET /api/sks/workspaces/analysis-runs/:runId

// Get history timeline
GET /api/sks/history/session/:sessionId
```

---

## Example Workflow: Viewing Past Analysis

### Scenario
You ran analysis on "PART-001" drawing 1 week ago, corrected 5 dimensions, and now want to review what you did.

### Steps:

**1. Find the Session**
```
SKS Workspace → Select "PART-001 - Batch 123"
```

**2. View Analysis History (Method A: History Tab)**
```
Click "History" tab
Filter by: "Engineering Analysis"
You'll see:
  ├─ Jan 15, 10:30 AM - Engineering Analysis (Page 1)
  │    By: John Engineer
  │    Mode: GEMINI_VISION_PRO
  │
  ├─ Jan 15, 10:30 AM - Candidates Generated (26 found)
  │    Top: diameter, thread_pitch, angle, ...
  │
  ├─ Jan 15, 10:35 AM - Review: CORRECT (diameter)
  │    Changed: 12.80 → 12.00 mm
  │    Comment: "Drawing shows 12.00"
  │
  ├─ Jan 15, 10:36 AM - Review: ACCEPT (thread_pitch)
  │    M10×1.5 accepted as correct
  │
  └─ ... (3 more corrections)
```

**3. View Analysis Details (Method B: Engineering Analysis Tab)**
```
Click "Engineering Analysis" tab
See list of past runs:

┌─────────────────────────────────────────┐
│ Past Analysis Runs (1)                  │
├─────────────────────────────────────────┤
│ Run #1 - January 15, 2024 10:30 AM     │
│ Page 1 · GEMINI_VISION_PRO              │
│ 26 candidates detected                  │
│ [View Details] [View on Drawing]        │
└─────────────────────────────────────────┘
```

**4. Click "View on Drawing"**
```
Opens interactive workspace with:
  - All 26 annotations on drawing
  - Corrected values displayed
  - Review status colors (green=accept, orange=correct)
  - Sidebar showing all dimension details
```

**5. Review Specific Corrections**
```
In sidebar, see each dimension:
  #1 ✓ Ø12.00 mm (Corrected)
     Original AI: 12.80 mm
     Corrected to: 12.00 mm
     
  #2 ✓ M10×1.5-6g (Accepted)
     AI extraction accepted
     
  #3 ✓ 15°~30° (Corrected)
     ...
```

---

## Data Retention & Audit Trail

### Soft Deletes
- Deleted candidates are **not physically deleted**
- They're marked with `isDeleted: true`
- Still stored in database for audit
- Can be restored by admin if needed

### Review History
- All reviews are **append-only**
- Previous reviews are never deleted
- Each review has a sequence number
- Complete audit trail preserved

### Corrections History
- Original AI values preserved
- Corrected values stored separately
- Both visible in history
- Can see "before" and "after" values

---

## Current Status Summary

| Feature | Status | Location |
|---------|--------|----------|
| **Past analysis storage** | ✅ Already exists | Database (EngineeringAnalysisRun) |
| **History timeline** | ✅ Already exists | SKS Workspace → History tab |
| **Past runs list** | ✅ Already exists | Engineering Analysis panel |
| **View past analysis** | ✅ Already exists | Click "View Details" on any past run |
| **Interactive view** | ✅ Already exists | Click "View on Drawing" |
| **Corrections history** | ✅ Already exists | Reviews stored with corrections |
| **Filter/search history** | ✅ Already exists | Filter by phase/actor |
| **API endpoints** | ✅ Already exists | `/api/sks/history/session/:id` |

---

## No Code Changes Needed!

**You already have everything you need.** The history feature is:
- ✅ **Built and working**
- ✅ **Storing all data**
- ✅ **Accessible via UI**
- ✅ **Filtering & searching**
- ✅ **Complete audit trail**

---

## Quick Reference: Where to Find What

| What You Want to See | Where to Look |
|---------------------|---------------|
| **Complete activity timeline** | SKS Workspace → History tab |
| **Past analysis runs list** | Engineering Analysis tab → Past Runs section |
| **Specific run details** | Click "View Details" on run |
| **Interactive drawing view** | Click "View on Drawing" on run |
| **Correction history** | History tab → Filter "Analysis Reviewed" |
| **Who did what** | History tab → Filter by actor |
| **Manual annotations** | Included in candidates, marked as sourceType='MANUAL' |
| **Deleted candidates** | Still in database (soft delete), not shown in UI by default |

---

## Screenshots Reference (Navigation Path)

```
Main Menu
  └─ SKS Workspace
       ├─ [Session Selector]
       │    └─ Select "PART-001 - Batch 123"
       │
       └─ [Tabs]
            ├─ Inspection (balloons)
            ├─ Engineering Analysis (AI detection)
            │    ├─ Run new analysis
            │    └─ Past Analysis Runs ← All past runs listed here
            │         └─ [View Details] [View on Drawing] ← Click to view
            │
            ├─ Characteristic Mapping
            ├─ Inspection Plans
            ├─ Execution
            ├─ LIR Reports
            │
            └─ History ← Complete timeline here
                 ├─ Filter by phase
                 ├─ Filter by actor
                 └─ See all events chronologically
```

---

## Troubleshooting

### "I don't see my past analysis"
**Check:**
1. Are you in the correct inspection session?
2. Did the analysis complete successfully?
3. Try refreshing the page
4. Check History tab → Filter by "Engineering Analysis"

### "History tab is empty"
**Check:**
1. Is an inspection session selected?
2. Has any activity been performed on this session?
3. Check browser console for API errors

### "Can't see deleted candidates"
**Expected behavior:** Deleted candidates are hidden by default (soft delete). They're still in the database but filtered from normal views. Admin users can potentially restore them.

---

## Future Enhancements (If Needed)

While the current history feature is comprehensive, potential additions could include:

1. **Date Range Filter** - Filter history by date range
2. **Export History** - Download history as PDF/Excel
3. **Comparison View** - Compare two analysis runs side-by-side
4. **Deleted Items View** - UI to view/restore soft-deleted candidates
5. **Statistics Dashboard** - Charts showing analysis trends over time
6. **Search Functionality** - Search for specific dimensions across all runs

But **these are not needed for basic history viewing** - the current implementation already covers all your requirements!

---

## Conclusion

**You don't need to develop anything new!**

The SKS inspection section **already has a complete history system** that:
- ✅ Stores all past engineering analysis runs
- ✅ Preserves all candidates and corrections
- ✅ Provides timeline view in History tab
- ✅ Allows viewing specific past runs
- ✅ Shows interactive drawing with past annotations
- ✅ Maintains complete audit trail

**Simply navigate to: SKS Workspace → History tab**

All your past analysis data is there, waiting for you to explore it!

