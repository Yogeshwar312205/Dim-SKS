# Phase 3D/3E/3F UI Walkthrough
**Step-by-Step Guide with Visual Instructions**

---

## Getting Started

### Step 0: Login and Navigation

1. **Open the application** in your browser:
   ```
   http://localhost:3000
   ```

2. **Login** with your credentials:
   - Email: your-email@company.com
   - Password: your-password
   - Click "Sign In"

3. **Navigate to SKS Workspace:**
   - Look at the left sidebar
   - Click on **"SKS Inspection Workspace"** (usually has a clipboard icon)
   - You should see the workspace header with "Phase 3C" badge

**What you'll see:**
- Header: "SKS Inspection Workspace" with cyan badge
- Warning banner about AI suggestions
- Session launcher section
- 6-step phase navigation (currently visible)

---

## Part 1: Create or Select a Session

### Option A: Create New Session

**If you don't have a session yet:**

1. **Session Launcher Panel** will show:
   - "No active session selected"
   - Dropdown to select a drawing
   - Form fields for part details

2. **Fill in the form:**
   ```
   Drawing: [Select from dropdown - e.g., "SKS-075-271.pdf"]
   Session Name: First Article Inspection
   Part Number: SKS-075-271
   Part Name: Mounting Bracket
   Revision: A
   Batch Number: LOT-2026-001
   ```

3. **Click "Start Workspace"**
   - System creates SKS workspace
   - URL updates with `?sessionId=...`
   - Session info appears in top section

### Option B: Select Existing Session

**If you have existing sessions:**

1. **Session dropdown** shows all your sessions
2. **Select one** from the list
3. Session loads automatically

**What you'll see after selection:**
- Session name and details displayed
- Part number, batch, drawing info visible
- 6 navigation tabs become active
- Currently on "Step 1: Engineering Analysis"

---

## Part 2: Navigate to Phase 3D (Inspection Plan)

### Access Inspection Plans

1. **Look at the navigation bar** (6 colored tabs)
2. **Click on "Step 3: Inspection Plan"** (third tab)
   - Tab shows: ClipboardList icon
   - Label: "Inspection Plan"
   - Subtitle: "Review requirements and methods"

**What you'll see:**
- Page title: "Inspection Plans"
- Blue "New Plan" button (top right)
- Either:
  - Empty state: "No inspection plans yet" with document icon
  - OR List of existing plans with status badges

---

## Part 3: Using Phase 3D (For Now - API Required)

### Current State: API-Only

**Important:** The UI currently shows the plan list, but the "New Plan" button is a placeholder. You must use the API to create plans until the full CRUD modal is implemented.

### Using the API (Temporary Method)

**Get your authentication token:**

1. Open browser Developer Tools (F12)
2. Go to Application/Storage → Local Storage
3. Find `auth-storage` or similar
4. Copy the JWT token value

**Use the API walkthrough script:**

```bash
# Edit the example script
cd docs
nano PHASE_3DEF_EXAMPLE_WALKTHROUGH.sh

# Update these values:
API_BASE="http://localhost:5001/api"
WORKSPACE_ID="your-workspace-id-from-url"
TOKEN="your-jwt-token-from-browser"

# Run the script
bash PHASE_3DEF_EXAMPLE_WALKTHROUGH.sh
```

**OR use curl directly:**

```bash
# Get workspace ID from URL bar:
# /sks?sessionId=abc123... → workspace ID in backend

# Create plan
curl -X POST "http://localhost:5001/api/sks/workspaces/{workspaceId}/inspection-plans" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "First Article Inspection Plan",
    "planNumber": "IP-001",
    "revision": "A",
    "status": "DRAFT"
  }'
```

### View Plans in UI

**After creating plans via API:**

1. **Refresh the page** or navigate away and back to Step 3
2. **You'll see your plans listed:**
   - Plan title (e.g., "First Article Inspection Plan")
   - Plan number and revision (e.g., "IP-001 Rev A")
   - Status badge (color-coded):
     - Gray: DRAFT
     - Yellow: IN_REVIEW
     - Green: APPROVED
     - Red: REJECTED
   - Item count (e.g., "3 items")

**Status Badge Colors:**
```
🔘 DRAFT        → Gray badge
🟡 IN_REVIEW    → Yellow/amber badge
🟢 APPROVED     → Green badge
🔴 REJECTED     → Red badge
⚫ SUPERSEDED   → Dark gray badge
```

---

## Part 4: Navigate to Phase 3E (Inspection Execution)

### Access Inspection Execution

1. **Click on "Step 4: Inspection Entry"** (fourth tab)
   - Icon: FileCheck2 (clipboard with checkmark)
   - Label: "Inspection Entry"
   - Subtitle: "Record actual observations"

**What you'll see:**
- Page title: "Inspection Execution"
- Either:
  - Empty state: "No inspection runs yet" with clipboard icon
  - OR List of execution runs

---

## Part 5: Using Phase 3E (For Now - API Required)

### Current State: API-Only

Similar to Phase 3D, the UI shows the run list but creation is via API.

### Start Inspection Run (API)

**Prerequisites:**
- Must have an APPROVED plan (see Phase 3D)
- Get plan ID from browser network tab or API response

```bash
# Start run
curl -X POST "http://localhost:5001/api/sks/workspaces/{workspaceId}/inspection-execution" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "planId": "plan-uuid-here",
    "runNumber": "RUN-001",
    "inspectorName": "John Smith",
    "equipmentUsed": "Mitutoyo Caliper #12345"
  }'

# Record observation
curl -X POST "http://localhost:5001/api/sks/workspaces/{workspaceId}/inspection-execution/{runId}/observations" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "planItemId": "item-uuid-here",
    "sampleIndex": 1,
    "actualValue": "25.42",
    "notes": "Measured at center"
  }'
```

### View Runs in UI

**After creating runs via API:**

1. **Refresh** or navigate to Step 4
2. **You'll see your runs listed:**
   - Run number (e.g., "RUN-001")
   - Associated plan (e.g., "Plan: IP-001 Rev A")
   - Observation count (e.g., "9 observations")
   - Status badge:
     - Gray: IN_PROGRESS
     - Blue: SUBMITTED
     - Green: COMPLETED

**Status Badge Colors:**
```
🔘 IN_PROGRESS  → Gray badge
🔵 SUBMITTED    → Blue badge
🟢 COMPLETED    → Green badge
```

---

## Part 6: Navigate to Phase 3F (SKS LIR Report)

### Access LIR Reports

1. **Click on "Step 5: SKS LIR Report"** (fifth tab)
   - Icon: FileSpreadsheet (document with grid)
   - Label: "SKS LIR Report"
   - Subtitle: "Prepare the inspection report"

**What you'll see:**
- Page title: "SKS LIR Reports"
- **Amber warning banner** (important):
  ```
  ⚠️ Official SKS LIR Template Required
  Report generation is pending official workbook template 
  configuration. All infrastructure is ready.
  ```
- Either:
  - Empty state: "No LIR reports yet" with document icon
  - OR List of reports with status

---

## Part 7: Using Phase 3F (For Now - API Required)

### Create LIR Report (API)

**Prerequisites:**
- APPROVED plan
- SUBMITTED execution run

```bash
# Create report
curl -X POST "http://localhost:5001/api/sks/workspaces/{workspaceId}/lir-reports" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "planId": "plan-uuid-here",
    "executionRunId": "run-uuid-here",
    "reportNumber": "LIR-001"
  }'
```

### View Reports in UI

**After creating reports via API:**

1. **Refresh** or navigate to Step 5
2. **Notice the warning banner** (always visible)
3. **You'll see your reports listed:**
   - Report number (e.g., "LIR-001")
   - Associated plan (e.g., "Plan: IP-001 Rev A")
   - Associated run (e.g., "Run: RUN-001")
   - Status badge:
     - Amber: PENDING_TEMPLATE (current state)
     - Green: GENERATED (future, when template configured)

**Status Badge Colors:**
```
🟡 PENDING_TEMPLATE → Amber badge (waiting for template)
🟢 GENERATED        → Green badge (ready to download)
```

### Why Reports Show PENDING_TEMPLATE

**Current Limitation:**

The official SKS LIR Excel template file has not been provided yet. Until it's configured:

- ✓ All validation checks run successfully
- ✓ Data is complete and ready
- ✓ Report metadata is stored
- ✗ Excel file generation is blocked
- ✗ Download returns error message

**What this means for you:**

1. You can create reports to validate data completeness
2. System confirms all measurements are recorded
3. Flags any issues (missing data, failed measurements)
4. Report will auto-generate once template is added

---

## Part 8: Understanding the Workflow

### Complete User Journey

**Visual Flow in UI:**

```
[Dashboard] 
    ↓ Click "SKS Inspection Workspace"
    ↓
[SKS Workspace - Session Launcher]
    ↓ Select/Create session
    ↓
[Navigation Bar with 6 Steps]
├─ Step 1: Engineering Analysis (Phase 3A/B)
├─ Step 2: Characteristic Mapping (Phase 3C)
├─ Step 3: Inspection Plan (Phase 3D) ← Create & approve plans
├─ Step 4: Inspection Entry (Phase 3E) ← Record measurements
├─ Step 5: SKS LIR Report (Phase 3F) ← Generate reports
└─ Step 6: History (Phase 3G) ← View audit trail
```

### Session Context

**Important:** All phases share the same workspace context:
- Selected session persists across all tabs
- Workspace ID in URL: `?sessionId=abc123`
- All data tied to this workspace
- Cannot mix data from different sessions

### Switching Sessions

1. Use session dropdown in launcher (top of page)
2. OR clear session and start new one
3. URL updates automatically
4. All phase data refreshes

---

## Part 9: Role-Based UI Differences

### What You See Based on Your Role

**ADMIN / ENGINEER:**
- ✓ Full access to all phases
- ✓ Can see DRAFT and APPROVED plans
- ✓ "New Plan" button visible (when implemented)
- ✓ Can create runs and reports
- ✓ Can correct observations

**INSPECTOR:**
- ✓ Can see APPROVED plans only
- ✗ DRAFT plans hidden from list
- ✓ Can create runs and record observations
- ✗ Cannot correct observations after submission
- ✗ Cannot create LIR reports

**VIEWER:**
- ✓ Can see APPROVED plans only
- ✓ Can view runs and reports
- ✗ Cannot create or modify anything
- Read-only access throughout

### How to Check Your Role

1. Click your profile icon (top right)
2. OR check registration confirmation
3. Role shown as badge: ADMIN, ENGINEER, INSPECTOR, or VIEWER

---

## Part 10: Tips for Current API-Based Workflow

### Finding Your Workspace ID

**Method 1: From URL**
```
Current URL: /sks?sessionId=abc123-def456...
                             ↑
                   This is the session ID
```

**Method 2: From Browser Console**
```javascript
// Open Developer Tools (F12)
// Console tab
// Run:
localStorage.getItem('sks-workspace-id')
```

**Method 3: From Network Tab**
1. Open Developer Tools (F12)
2. Network tab
3. Click on any API call
4. Look at request URL for workspace ID

### Using Postman or Thunder Client

**Setup:**

1. **Create new request**
2. **Set base URL:** `http://localhost:5001/api`
3. **Add Authorization header:**
   ```
   Key: Authorization
   Value: Bearer YOUR_JWT_TOKEN
   ```
4. **Set Content-Type:**
   ```
   Key: Content-Type
   Value: application/json
   ```

**Collection of requests:**

```
Phase 3D - Inspection Plans
├─ POST   /sks/workspaces/{id}/inspection-plans
├─ GET    /sks/workspaces/{id}/inspection-plans
├─ POST   /sks/workspaces/{id}/inspection-plans/{planId}/items
├─ POST   /sks/workspaces/{id}/inspection-plans/{planId}/review
└─ DELETE /sks/workspaces/{id}/inspection-plans/{planId}/items/{itemId}

Phase 3E - Inspection Execution
├─ POST   /sks/workspaces/{id}/inspection-execution
├─ GET    /sks/workspaces/{id}/inspection-execution
├─ POST   /sks/workspaces/{id}/inspection-execution/{runId}/observations
├─ POST   /sks/workspaces/{id}/inspection-execution/{runId}/submit
└─ POST   /sks/workspaces/{id}/inspection-execution/{runId}/observations/{obsId}/correct

Phase 3F - LIR Reports
├─ POST   /sks/workspaces/{id}/lir-reports
├─ GET    /sks/workspaces/{id}/lir-reports
├─ GET    /sks/workspaces/{id}/lir-reports/{reportId}
└─ GET    /sks/workspaces/{id}/lir-reports/{reportId}/download
```

### Refreshing Data in UI

**After API changes:**

1. **Navigate away** from current phase tab
2. **Navigate back** to see updated data
3. OR **Refresh entire page** (F5)
4. OR **Close and reopen** workspace

---

## Part 11: Future UI Enhancements

### What's Coming (Not Yet Implemented)

**Phase 3D - Full Plan Management:**
- ✓ Modal dialog for "New Plan" button
- ✓ Inline item editor (add/edit/delete)
- ✓ Review workflow UI (submit/approve/reject buttons)
- ✓ Plan comparison (view differences between revisions)

**Phase 3E - Full Execution Interface:**
- ✓ "Start Run" wizard (select plan, enter details)
- ✓ Observation recording form (table view)
- ✓ Real-time evaluation display
- ✓ Correction dialog (with reason input)
- ✓ Run summary dashboard (pass/fail charts)

**Phase 3F - Report Generation:**
- ✓ Report creation wizard
- ✓ Validation preview (before creation)
- ✓ Template configuration UI
- ✓ One-click download (when template ready)

### Why API-First Approach

**Benefits:**
1. **Backend fully tested** (30/30 tests passing)
2. **Business logic validated** before UI complexity
3. **APIs stable** - UI can iterate independently
4. **Integration ready** for other tools/scripts
5. **Documentation complete** for future UI developers

---

## Part 12: Troubleshooting UI Issues

### Plans/Runs/Reports Don't Show

**Problem:** Created via API but not visible in UI

**Solutions:**
1. ✓ Refresh the page (F5)
2. ✓ Navigate to different tab and back
3. ✓ Verify correct workspace/session selected
4. ✓ Check browser console for errors (F12)
5. ✓ Confirm API returned success (200 status)

### "Coming Soon" Still Shows

**Problem:** Phase tabs still show placeholder content

**Solutions:**
1. ✓ Clear browser cache (Ctrl+Shift+Delete)
2. ✓ Hard refresh (Ctrl+F5)
3. ✓ Verify frontend rebuild completed
4. ✓ Check correct branch: `feature/sks-engineering-persistence`

### Status Badges Wrong Color

**Problem:** Badge shows wrong status or color

**Solution:**
- This is cosmetic only - API has correct status
- Refresh page to sync UI
- Check backend logs if persists

### Cannot Create Plan/Run

**Problem:** 403 Forbidden or Access Denied

**Solutions:**
1. ✓ Verify your role (INSPECTOR cannot create plans)
2. ✓ Check workspace access (registered to session?)
3. ✓ Confirm JWT token valid (not expired)
4. ✓ Verify correct workspace ID in URL

---

## Part 13: Quick Reference

### UI Elements by Phase

**Phase 3D UI:**
```
┌──────────────────────────────────────┐
│ Inspection Plans             [+ New] │
├──────────────────────────────────────┤
│ ┌──────────────────────────────────┐ │
│ │ First Article Inspection Plan    │ │
│ │ IP-001 Rev A • APPROVED      [🟢]│ │
│ │ 3 items                          │ │
│ └──────────────────────────────────┘ │
└──────────────────────────────────────┘
```

**Phase 3E UI:**
```
┌──────────────────────────────────────┐
│ Inspection Execution                 │
├──────────────────────────────────────┤
│ ┌──────────────────────────────────┐ │
│ │ RUN-001                      [🔵]│ │
│ │ Plan: IP-001 Rev A               │ │
│ │ 9 observations                   │ │
│ └──────────────────────────────────┘ │
└──────────────────────────────────────┘
```

**Phase 3F UI:**
```
┌──────────────────────────────────────┐
│ ⚠️ Template Required                │
├──────────────────────────────────────┤
│ ┌──────────────────────────────────┐ │
│ │ LIR-001                      [🟡]│ │
│ │ Plan: IP-001 Rev A               │ │
│ │ Run: RUN-001                     │ │
│ └──────────────────────────────────┘ │
└──────────────────────────────────────┘
```

### Navigation Shortcuts

```
Alt+1  → Step 1 (Engineering Analysis)
Alt+2  → Step 2 (Characteristic Mapping)
Alt+3  → Step 3 (Inspection Plan) ← Phase 3D
Alt+4  → Step 4 (Inspection Entry) ← Phase 3E
Alt+5  → Step 5 (SKS LIR Report) ← Phase 3F
Alt+6  → Step 6 (History)
```

*(May not work in all browsers)*

---

## Summary: Current State

**What Works Now:**
- ✓ Navigation to all 3 phases
- ✓ View lists of plans/runs/reports
- ✓ Status badges display correctly
- ✓ Workspace context preserved
- ✓ Role-based filtering (INSPECTOR sees APPROVED only)

**What Requires API:**
- ⚠ Creating plans
- ⚠ Adding plan items
- ⚠ Approving plans
- ⚠ Starting runs
- ⚠ Recording observations
- ⚠ Creating reports

**What's Blocked:**
- ⚠ LIR report download (needs template)

**Next Steps:**
1. Use API to create test data (see example script)
2. View results in UI to verify workflow
3. Wait for full CRUD modals (future enhancement)
4. Provide LIR template to enable downloads

---

## Documentation Index

- **This Guide:** UI walkthrough and screenshots
- **User Guide:** `docs/PHASE_3DEF_USER_GUIDE.md` (complete API reference)
- **Quick Ref:** `docs/PHASE_3DEF_QUICK_REFERENCE.md` (commands and patterns)
- **Example:** `docs/PHASE_3DEF_EXAMPLE_WALKTHROUGH.sh` (bash script)
- **Workflow:** Mermaid diagram (see artifacts)

---

**End of UI Walkthrough**
