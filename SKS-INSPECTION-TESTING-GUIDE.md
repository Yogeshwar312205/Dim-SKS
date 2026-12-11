# SKS Inspection System - Complete Testing Guide
**Testing Flow for Phase 3A through 3F**

---

## 🚀 Setup Instructions

### 1. Start All Services

#### Terminal 1: PDF Service (Optional)
```bash
cd pdf-service
npm run dev
# Should run on http://localhost:8001
```

#### Terminal 2: Backend Server
```bash
cd backend
npm run dev
# Should run on http://localhost:5001
```

#### Terminal 3: Frontend Application
```bash
cd frontend
npm run dev
# Should run on http://localhost:5173
```

### 2. Open Browser
Navigate to: **http://localhost:5173**

### 3. Login
- Use your existing credentials or create a new user
- Recommended roles for testing:
  - **ENGINEER**: Full access to all features
  - **ADMIN**: Can approve plans
  - **INSPECTOR**: Can execute inspections

---

## 📋 Complete Testing Flow (90 minutes)

---

## Phase 3A: Drawing Upload & Registration (10 minutes)

### Step 1: Upload a Drawing
1. Navigate to **"Drawings"** section from main navigation
2. Click **"Upload Drawing"** button
3. Select a PDF file (preferably a technical drawing with dimensions)
4. Fill in details:
   - Drawing name: `TEST-DRAWING-001`
   - Revision: `A`
   - Page count: (auto-detected or manual)
5. Click **"Upload"**
6. ✅ **Verify**: Drawing appears in the drawings list

### Step 2: Register SKS Session
1. Navigate to **"SKS Workspace"**
2. In the Session Launcher panel:
   - Select the uploaded drawing: `TEST-DRAWING-001`
   - Enter part number: `PART-001`
   - Enter part name: `Test Bracket`
   - Enter revision: `A`
   - Enter batch number: `BATCH-001`
3. Click **"Start Session"**
4. ✅ **Verify**: Session created, workspace ID shown in URL

---

## Phase 3B: Engineering Analysis (10 minutes)

### Step 3: Run AI Analysis
1. Ensure you're in the **"Engineering Analysis"** tab (should be active after session creation)
2. Review the drawing preview (if PDF service is running)
3. Click **"Start Engineering Analysis"** button
4. Wait for analysis to complete (~30-60 seconds)
5. ✅ **Verify**: Analysis results appear with:
   - Suggested characteristics
   - Tolerances
   - Measurement methods
   - Inspection types

### Step 4: Review Analysis Results
1. Scroll through the analysis results
2. Check the structured JSON output
3. ✅ **Verify**: 
   - Characteristics detected
   - Specifications parsed
   - Tolerance values extracted
   - Measurement methods suggested

**Expected Output Example**:
```json
{
  "characteristics": [
    {
      "name": "Overall Length",
      "nominal": "25.4",
      "upperTol": "0.1",
      "lowerTol": "0.1",
      "unit": "mm",
      "method": "DIMENSIONAL"
    }
  ]
}
```

---

## Phase 3C: Characteristic Mapping (15 minutes)

### Step 5: Navigate to Characteristic Mapping
1. Click the **"Characteristic Mapping"** tab
2. ✅ **Verify**: Engineering analysis results are pre-loaded
3. ✅ **Verify**: "Register Characteristics" button is visible

### Step 6: Create Characteristic Mappings
1. Review the characteristics from engineering analysis
2. Modify any characteristics if needed:
   - Edit specification values
   - Adjust tolerances
   - Change measurement methods
3. Click **"Register Characteristics"** button
4. ✅ **Verify**: Success message appears
5. ✅ **Verify**: Characteristics now appear in the mapped list below

### Step 7: Verify Characteristics Registered
1. Scroll to "Registered Characteristics" section
2. ✅ **Verify**: Each characteristic shows:
   - Characteristic number (auto-generated)
   - Name and specification
   - Tolerance range
   - Measurement method
   - Drawing reference
3. ✅ **Verify**: Can view/edit each characteristic
4. ✅ **Verify**: Characteristics are saved to the workspace

---

## Phase 3D: Inspection Plan Creation (15 minutes)

### Step 8: Navigate to Inspection Plan
1. Click the **"Inspection Plan"** tab
2. ✅ **Verify**: "New Plan" button is visible (requires ENGINEER/ADMIN role)
3. ✅ **Verify**: Empty state message if no plans exist

### Step 9: Create Inspection Plan
1. Click **"New Plan"** button
2. Modal dialog should open with two steps
3. **Step 1 - Plan Configuration**:
   - Plan Number: `IP-001`
   - Title: `First Article Inspection Plan`
   - Description: `Inspection plan for TEST-DRAWING-001`
4. Click **"Next"** (or **"Create Plan & Add Items"**)

### Step 10: Add Inspection Plan Items
1. **Step 2 - Add Items** (in the same dialog or separate step)
2. Click **"Add Item"** or select from mapped characteristics
3. For Item #1:
   - Characteristic: Select `Overall Length` (from mapped characteristics)
   - Specification: `25.4`
   - Upper Tolerance: `0.1`
   - Lower Tolerance: `0.1`
   - Unit: `mm`
   - Measurement Method: `DIMENSIONAL`
   - Instrument: `Caliper ±0.01mm`
   - Inspection Type: `FIRST_ARTICLE`
   - Sample Size: `3`
   - Acceptance Criteria: `All samples within tolerance`
4. Click **"Add Item"** to confirm
5. Repeat to add 2-3 more items
6. Click **"Save Plan"** or **"Complete"**
7. ✅ **Verify**: Plan appears in the plan list with status **DRAFT**

### Step 11: Review Plan Details
1. Click on the created plan in the list
2. Right panel should show plan details:
   - Plan number and revision
   - Status: DRAFT
   - Item count: 3
3. ✅ **Verify**: All items are listed with their specifications

### Step 12: Submit Plan for Review
1. With plan selected, click **"Submit for Review"** button
2. ✅ **Verify**: Status changes from **DRAFT** → **IN_REVIEW**
3. ✅ **Verify**: Submit button is now disabled

### Step 13: Approve Plan (requires ADMIN/ENGINEER role)
1. Click **"Approve"** button
2. Add comment (optional): `Specifications verified. Approved for inspection.`
3. Click **"Approve"**
4. ✅ **Verify**: Status changes from **IN_REVIEW** → **APPROVED**
5. ✅ **Verify**: Plan is now marked as **IMMUTABLE** (cannot be edited)
6. ✅ **Verify**: Approve/Reject buttons are hidden

---

## Phase 3E: Inspection Execution (20 minutes)

### Step 14: Navigate to Inspection Execution
1. Click the **"Inspection Entry"** tab (or **"Inspection Execution"**)
2. ✅ **Verify**: "Start New Run" button is visible
3. ✅ **Verify**: Empty state message if no runs exist

### Step 15: Start Inspection Run
1. Click **"Start New Run"** button
2. Modal dialog opens with multi-step form

3. **Step 1 - Configure Run**:
   - Run Number: `RUN-001` (auto-suggested)
   - Select Plan: Choose the **APPROVED** plan created earlier (`IP-001`)
   - Remarks: `First article inspection run`
4. Click **"Next"** to proceed to observations

### Step 16: Record Observations (Step 2)
1. **Step 2 - Record Observations** screen should show all plan items
2. For **Item #1** (Overall Length, 3 samples):
   - **Sample 1**: Enter `25.42`
   - **Sample 2**: Enter `25.38`
   - **Sample 3**: Enter `25.52`
3. ✅ **Verify**: As you enter values, evaluation status appears:
   - Sample 1: 25.42 → **PASS** ✅ (green badge)
   - Sample 2: 25.38 → **PASS** ✅ (green badge)
   - Sample 3: 25.52 → **FAIL** ❌ (red badge)
4. ✅ **Verify**: Evaluation reason shows: `"Within tolerance"` or `"Out of tolerance"`

### Step 17: Continue Recording Observations
1. For **Item #2** (single sample):
   - Enter a value within tolerance
   - ✅ **Verify**: Shows **PASS** status
2. For **Item #3** (if no tolerance defined):
   - Enter any value
   - ✅ **Verify**: Shows **UNRESOLVED_CRITERIA** ⚠️ (yellow badge)
3. ✅ **Verify**: Each observation immediately shows evaluation status

### Step 18: Review Observation Summary
1. At the bottom of the form, check the summary:
   - **PASS**: 3 observations
   - **FAIL**: 1 observation
   - **UNRESOLVED_CRITERIA**: 1 observation
2. ✅ **Verify**: Counts are correct

### Step 19: Submit Inspection Run (Step 3)
1. Click **"Next"** or **"Submit Run"**
2. **Step 3 - Review & Submit** screen shows:
   - Total observations recorded
   - Evaluation summary
   - Any failed measurements highlighted
3. Add completion notes (optional): `Run completed. 1 measurement out of spec.`
4. Click **"Submit Run"**
5. ✅ **Verify**: Success message appears
6. ✅ **Verify**: Run appears in the run list with status **SUBMITTED**

### Step 20: View Run Details
1. Click on the submitted run in the list
2. Right panel should show:
   - Run number: RUN-001
   - Plan reference: IP-001 Rev 1
   - **Inspector name**: (should now display correctly - was fixed!)
   - Status: SUBMITTED
   - Observation count: 5
3. Expand observations section
4. ✅ **Verify**: All observations listed with:
   - Item name
   - Sample number
   - Actual value
   - Evaluation status (PASS/FAIL/UNRESOLVED)
   - Evaluation reason

---

## Phase 3F: LIR Report Generation (15 minutes)

### Step 21: Navigate to LIR Reports
1. Click the **"LIR Report"** tab
2. ✅ **Verify**: "Create Report" button is visible
3. ✅ **Verify**: Empty state message if no reports exist

### Step 22: Create LIR Report
1. Click **"Create Report"** button
2. Modal dialog opens

3. **Report Configuration**:
   - Report Number: `LIR-001` (auto-suggested)
   - Select Plan: Choose `IP-001`
   - Select Execution Run: Choose `RUN-001`
   - Description: `First article inspection report`
4. ✅ **Verify**: Validation details display:
   - Total plan items: 3
   - Observations recorded: 5
   - Unresolved criteria count: 1
   - Failed measurements: 1
5. Click **"Create Report"**

### Step 23: Verify Report Creation
1. ✅ **Verify**: Success message appears
2. ✅ **Verify**: Report appears in the report list
3. ✅ **Verify**: Status shows **PENDING_TEMPLATE** ⚠️

### Step 24: Review Report Details
1. Click on the report in the list
2. Right panel should show:
   - Report number: LIR-001
   - Plan: IP-001 Rev 1
   - Run: RUN-001
   - Status: **PENDING_TEMPLATE**
   - Warning message: "Template not configured"
3. ✅ **Verify**: Download button is **disabled** or shows warning
4. ✅ **Verify**: Validation metadata is displayed:
   - Total items inspected
   - Observations with unresolved criteria
   - Failed measurements count

### Step 25: Understand Template Status
1. ✅ **Verify**: PENDING_TEMPLATE warning explains:
   - Report is created and saved
   - Validation metadata is stored
   - PDF generation requires template configuration
   - Download will be enabled once template is configured

---

## 🔍 Additional Verification Tests (15 minutes)

### Test 26: Role-Based Access Control

#### As INSPECTOR:
1. Log out and log in as INSPECTOR role
2. Navigate to Inspection Plan tab
3. ✅ **Verify**: Can only see **APPROVED** plans
4. ✅ **Verify**: Cannot see DRAFT plans
5. ✅ **Verify**: "New Plan" button is **hidden** or **disabled**
6. Navigate to Inspection Execution
7. ✅ **Verify**: Can create new runs
8. ✅ **Verify**: Can record observations

#### As ENGINEER:
1. Log out and log in as ENGINEER role
2. Navigate to Inspection Plan tab
3. ✅ **Verify**: Can see **ALL** plans (DRAFT + APPROVED)
4. ✅ **Verify**: Can create new plans
5. ✅ **Verify**: Can submit plans for review
6. ✅ **Verify**: Can approve plans
7. ✅ **Verify**: Can create LIR reports

#### As ADMIN:
1. Log out and log in as ADMIN role
2. ✅ **Verify**: Full access to all features
3. ✅ **Verify**: Can approve plans
4. ✅ **Verify**: Can create reports

### Test 27: Workspace Isolation
1. Create a second inspection session with different drawing
2. Navigate between sessions (change sessionId in URL or use session selector)
3. ✅ **Verify**: Each session shows only its own:
   - Inspection plans
   - Execution runs
   - LIR reports
4. ✅ **Verify**: Cannot see data from other sessions

### Test 28: Plan Immutability
1. Navigate to an **APPROVED** plan
2. ✅ **Verify**: Cannot edit plan title or description
3. ✅ **Verify**: Cannot add new items
4. ✅ **Verify**: Cannot delete existing items
5. ✅ **Verify**: Cannot change item specifications
6. ✅ **Verify**: UI shows "Plan is immutable after approval" message

### Test 29: Observation Evaluation Logic
1. Create a new inspection run
2. Test boundary conditions:
   - **Lower boundary**: Enter exactly `nominal - lowerTolerance`
     - ✅ **Expected**: PASS
   - **Upper boundary**: Enter exactly `nominal + upperTolerance`
     - ✅ **Expected**: PASS
   - **Below lower**: Enter `nominal - lowerTolerance - 0.01`
     - ✅ **Expected**: FAIL
   - **Above upper**: Enter `nominal + upperTolerance + 0.01`
     - ✅ **Expected**: FAIL
   - **Missing tolerance**: Item with no tolerance defined
     - ✅ **Expected**: UNRESOLVED_CRITERIA

### Test 30: Navigation Flow
1. ✅ **Verify**: Can navigate forward through all phases:
   - Engineering Analysis → Characteristic Mapping → Inspection Plan → Inspection Execution → LIR Report
2. ✅ **Verify**: Can navigate backward through phases
3. ✅ **Verify**: Session context is maintained across all phases
4. ✅ **Verify**: URL reflects current phase and session
5. ✅ **Verify**: Browser back/forward buttons work correctly
6. ✅ **Verify**: Page refresh preserves session and phase

---

## 🐛 Known Issues to Check

### Issue 1: Inspector Name Display (FIXED)
1. Create and view an inspection run
2. ✅ **Verify**: Inspector name displays correctly (not "undefined")
3. ✅ **Verify**: Shows actual user name who created the run
4. **Status**: Should be fixed now

### Issue 2: Observation Correction (NOT IMPLEMENTED)
1. Find a **FAIL** observation in a submitted run
2. ⚠️ **Expected**: No "Correct" button available
3. ⚠️ **Expected**: Cannot correct observation through UI
4. **Workaround**: Use backend API directly
5. **Status**: Backend works, UI dialog not implemented

---

## 🎨 Visual/UX Checks

### Check List:
- [ ] All buttons are clickable and responsive
- [ ] Modal dialogs open/close smoothly
- [ ] Forms validate input (required fields, number formats)
- [ ] Error messages display clearly
- [ ] Success messages appear after operations
- [ ] Loading spinners show during API calls
- [ ] Tables and lists are readable
- [ ] Status badges use correct colors:
  - **PASS**: Green
  - **FAIL**: Red
  - **UNRESOLVED**: Yellow/Amber
  - **PENDING**: Gray/Blue
- [ ] Responsive design works on different screen sizes
- [ ] Dark mode toggle works (if implemented)
- [ ] Text is readable with good contrast
- [ ] Icons are meaningful and consistent

---

## 📊 Expected Data After Complete Flow

After completing all tests, your database should contain:

### Drawings
- 1 drawing: `TEST-DRAWING-001`

### SKS Session
- 1 session for `TEST-DRAWING-001`
- Part number: `PART-001`
- Batch: `BATCH-001`

### Engineering Analysis
- 1 analysis result with suggested characteristics

### Characteristic Mappings
- 3-5 registered characteristics

### Inspection Plans
- 1 plan: `IP-001` with status **APPROVED**
- 3 plan items with specifications

### Inspection Runs
- 1 run: `RUN-001` with status **SUBMITTED**
- 5 observations:
  - 3 PASS
  - 1 FAIL
  - 1 UNRESOLVED_CRITERIA

### LIR Reports
- 1 report: `LIR-001` with status **PENDING_TEMPLATE**
- Validation metadata stored

---

## 🚨 Common Issues & Solutions

### Issue: "Cannot create plan"
- **Cause**: Not logged in as ENGINEER or ADMIN
- **Solution**: Check user role, switch to ENGINEER/ADMIN account

### Issue: "Cannot see APPROVED plans"
- **Cause**: Plan not approved yet
- **Solution**: Approve plan first as ADMIN/ENGINEER

### Issue: "Cannot start inspection run"
- **Cause**: No approved plans available
- **Solution**: Create and approve a plan first

### Issue: "Evaluation status shows UNRESOLVED"
- **Cause**: Tolerance not defined for characteristic
- **Solution**: Expected behavior - add tolerances in plan item

### Issue: "Report download disabled"
- **Cause**: PENDING_TEMPLATE status (expected)
- **Solution**: Template configuration needed (separate feature)

### Issue: "Session not found"
- **Cause**: Session ID in URL is invalid or expired
- **Solution**: Clear session and create new one

### Issue: "Inspector name shows undefined"
- **Cause**: Type mismatch (should be fixed now)
- **Solution**: Refresh page, verify backend is running latest code

---

## ✅ Testing Completion Checklist

After completing all tests, verify:

- [ ] All 6 phases are accessible from navigation
- [ ] Can create and approve inspection plan
- [ ] Can record observations with correct evaluations
- [ ] PASS/FAIL/UNRESOLVED statuses display correctly
- [ ] Can create LIR report
- [ ] Report shows PENDING_TEMPLATE status
- [ ] Inspector name displays (not undefined)
- [ ] Role-based permissions work
- [ ] Workspace isolation works
- [ ] Approved plans are immutable
- [ ] No console errors in browser DevTools
- [ ] All API calls succeed (check Network tab)
- [ ] Data persists after page refresh

---

## 📝 Bug Reporting Template

If you find issues, report them with this format:

```markdown
**Issue**: Brief description

**Steps to Reproduce**:
1. Step one
2. Step two
3. Step three

**Expected Behavior**: What should happen

**Actual Behavior**: What actually happens

**Screenshots**: (if applicable)

**Browser**: Chrome/Firefox/Safari/Edge + version

**Console Errors**: (from DevTools Console tab)

**Network Errors**: (from DevTools Network tab)
```

---

## 🎯 Success Criteria

**Testing is complete when**:
- ✅ All 30 test steps executed
- ✅ All verification points checked
- ✅ No blocking issues found
- ✅ Core workflows functional
- ✅ Data persists correctly
- ✅ Visual rendering is acceptable

**Estimated Total Time**: 90 minutes

---

Good luck with testing! 🚀
