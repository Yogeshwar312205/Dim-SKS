# SKS History Feature - Testing Guide

## Prerequisites

Before testing the history feature, ensure:

1. ✅ Backend is built: `cd backend && npm run build`
2. ✅ Frontend dependencies installed: `cd frontend && npm install`
3. ✅ Database migration completed (11 tables exist)
4. ✅ At least one test user exists in database
5. ✅ Backend running on port 5001
6. ✅ Frontend running on port 3001

## Starting the Application

### Terminal 1: Backend
```powershell
cd d:\Dim-SKS\backend
npm start
```

Expected output:
```
> dim-ballooning-backend@1.0.0 start
> node dist/server.js

✅ Backend server running on http://localhost:5001
✅ Database connected
```

### Terminal 2: Frontend
```powershell
cd d:\Dim-SKS\frontend
npm start
```

Expected output:
```
Compiled successfully!

You can now view frontend in the browser.
  Local:            http://localhost:3001
  On Your Network:  http://192.168.x.x:3001
```

### Terminal 3: PDF Service (for AI extraction)
```powershell
cd d:\Dim-SKS\pdf-service
venv\Scripts\activate
python -m uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
```

## Test Scenarios

### Test 1: Empty History (No Events)

**Goal:** Verify empty state displays correctly

**Steps:**
1. Navigate to `http://localhost:3001`
2. Login with test credentials
3. Go to SKS Workspace
4. Create a brand new session (don't do anything else)
5. Click on **History** tab

**Expected Result:**
- ℹ️ Info alert displays: "No history events found for this session"
- No timeline items shown
- Filters are disabled or show no options

---

### Test 2: Basic Session History

**Goal:** Verify session creation and drawing upload events

**Steps:**
1. Create a new SKS session:
   - Drawing: Select any PDF
   - Name: "Test History Session"
   - Part Number: "HIST-001"
   - Part Name: "History Test Part"
   - Batch: "B-TEST-001"
2. Click **History** tab

**Expected Events:**
1. ✅ **Session Created** (timestamp ~creation time)
   - Details: Part HIST-001, Batch B-TEST-001
   - Actor: Your username
   
2. ✅ **Drawing Linked** (same timestamp)
   - Details: Drawing name, page count
   - Actor: Your username

**Verification:**
- Events are in chronological order
- Timestamps match creation time
- Actor names are correct
- Event details are accurate

---

### Test 3: Balloon Creation Events

**Goal:** Verify balloon events appear in history

**Steps:**
1. Continue with session from Test 2
2. Navigate to dimension ballooning view
3. Create 3 balloons on page 1
4. Return to SKS Workspace
5. Click **History** tab

**Expected Events:**
3 new **Balloon Created** events:
- Balloon #1, Page 1, coordinates
- Balloon #2, Page 1, coordinates
- Balloon #3, Page 1, coordinates

**Verification:**
- Each balloon has its own event
- Balloon numbers are correct (1, 2, 3)
- Timestamps show creation order
- Coordinates are displayed

---

### Test 4: Measurement Recording Events

**Goal:** Verify measurement extraction appears in history

**Steps:**
1. Continue with session from Test 3
2. Navigate to inspection view
3. Add measurements to the 3 balloons (manual or AI extraction)
4. Return to SKS Workspace
5. Click **History** tab

**Expected Events:**
1-3 **Measurement Recorded** events (may be grouped):
- Balloons: Shows list of balloon numbers
- Extraction mode: MANUAL, GEMINI_VISION_AI, or GLM_OCR_AUTOMATIC
- Count: Number of measurements

**Verification:**
- Grouped events show multiple balloons
- Extraction mode matches method used
- Timestamps reflect when measurements were added

---

### Test 5: Engineering Analysis Events

**Goal:** Verify AI analysis events are tracked

**Steps:**
1. Continue with session from Test 4
2. Go to SKS Workspace → Engineering Analysis tab
3. Run engineering analysis on page 1
4. Wait for analysis to complete
5. Click **History** tab

**Expected Events:**
1. ✅ **Engineering Analysis**
   - Page: 1
   - Extraction Mode: GEMINI_VISION_AI
   - Status: COMPLETED
   
2. ✅ **Candidates Generated**
   - Total Candidates: X (depends on drawing)
   - Top 3 candidates with confidence scores

**Verification:**
- Analysis timestamp matches run time
- Status shows COMPLETED
- Candidates list shows parameters with values and units
- Confidence scores are percentages (0-100%)

---

### Test 6: Review Events

**Goal:** Verify engineer reviews are tracked

**Steps:**
1. Continue with session from Test 5
2. In Engineering Analysis panel, review candidates
3. Approve or reject candidates with comments
4. Click **History** tab

**Expected Events:**
Multiple **Analysis Reviewed** events:
- Parameter name
- Original text
- Decision: APPROVED or REJECTED
- Corrections (if any)
- Comments (if any)

**Verification:**
- Each review has its own event
- Decisions match what you selected
- Corrections show modified values
- Comments appear in details

---

### Test 7: Report Generation Events

**Goal:** Verify report generation is tracked

**Steps:**
1. Continue with session from Test 6
2. Navigate to Reports section
3. Generate an Excel report
4. Generate a PDF report
5. Return to SKS Workspace → History tab

**Expected Events:**
1. ✅ **Report Generated** (Excel)
   - Type: EXCEL
   - File path: /reports/...xlsx
   
2. ✅ **Report Generated** (PDF)
   - Type: MARKED_PDF
   - File path: /reports/...pdf

**Verification:**
- Each report has its own event
- File paths are complete
- Timestamps match generation time

---

### Test 8: Collaborator Events

**Goal:** Verify collaborator additions are tracked

**Steps:**
1. Create a new session (or use existing)
2. Add another user as collaborator
3. Click **History** tab

**Expected Event:**
✅ **Collaborator Added**
- Collaborator name
- Collaborator role
- Access level: COLLABORATOR

**Verification:**
- Collaborator details are correct
- Timestamp shows when they were added
- Actor is the person who added them

---

### Test 9: Filter by Phase

**Goal:** Verify phase filtering works

**Steps:**
1. Use session from Test 7 (should have many events)
2. Click **History** tab
3. Click **Filter by Phase** dropdown
4. Select "Engineering Analysis"

**Expected Result:**
- Only Engineering Analysis events show
- Timeline updates immediately
- Event count updates (e.g., "Total Events: 42 | Filtered: 2")
- Other event types are hidden

**Additional Tests:**
- Select "Balloon Created" → Only balloon events
- Select "Measurement Recorded" → Only measurement events
- Select "All Phases" → All events return

---

### Test 10: Filter by Actor

**Goal:** Verify actor filtering works

**Steps:**
1. Use session from Test 7
2. If possible, have events from multiple users
3. Click **History** tab
4. Click **Filter by Actor** dropdown
5. Select a specific user

**Expected Result:**
- Only events by that user show
- Timeline updates immediately
- Event count updates
- Other users' events are hidden

**Additional Tests:**
- Select different user → Events switch
- Select "All Users" → All events return

---

### Test 11: Combined Filters

**Goal:** Verify multiple filters work together

**Steps:**
1. Use session from Test 7
2. Click **History** tab
3. Set **Filter by Phase** = "Analysis Reviewed"
4. Set **Filter by Actor** = Specific engineer

**Expected Result:**
- Only review events by that engineer show
- Timeline shows intersection of both filters
- Event count reflects combined filter
- If no events match, shows "No history events found"

---

### Test 12: Chronological Order

**Goal:** Verify events are always in time order

**Steps:**
1. Use session with many events
2. Click **History** tab
3. Scroll through entire timeline

**Verification:**
- Events are sorted oldest to newest (top to bottom)
- Timestamps always increase or stay same
- No events appear out of order

---

### Test 13: Error Handling

**Goal:** Verify error states display correctly

**Steps:**
1. Click **History** tab
2. While loading, stop backend server
3. Wait for timeout

**Expected Result:**
- ❌ Error alert displays
- Message: "Failed to fetch session history"
- No crash or white screen
- Timeline is empty or shows error state

**Recovery:**
- Restart backend
- Reload page or switch tabs
- History should load successfully

---

### Test 14: Loading State

**Goal:** Verify loading indicator works

**Steps:**
1. Click **History** tab
2. Observe during initial load

**Expected Result:**
- ⏳ Circular loading spinner displays
- Centered on page
- Timeline area is not visible yet
- No "flash" of empty content

**Note:** May be very quick if database is fast

---

### Test 15: Performance Test

**Goal:** Verify performance with many events

**Steps:**
1. Create a session with 50+ events:
   - 20 balloons
   - 20 measurements
   - 5 analysis runs
   - 5 reviews
   - 2 reports
2. Click **History** tab

**Expected Result:**
- Timeline loads within 1-2 seconds
- No lag when scrolling
- Filters apply instantly
- No browser console errors

**Performance Benchmarks:**
- < 50 events: Instant
- 50-100 events: < 2 seconds
- 100-200 events: < 5 seconds
- > 200 events: May need optimization

---

## API Testing (Advanced)

### Direct API Call Test

**Goal:** Test backend endpoints directly

**Tool:** Postman, curl, or browser DevTools

#### Get Session History
```bash
curl -X GET "http://localhost:5001/api/sks/history/session/SESSION_ID" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**Expected Response:**
```json
{
  "sessionId": "uuid",
  "sessionName": "Test History Session",
  "partNumber": "HIST-001",
  "totalEvents": 10,
  "history": [
    {
      "id": "session-created-...",
      "timestamp": "2024-01-15T10:30:00.000Z",
      "phase": "SESSION_CREATED",
      "actor": {
        "id": "user-id",
        "name": "John Doe",
        "role": "INSPECTOR"
      },
      "details": {
        "sessionName": "Test History Session",
        "partNumber": "HIST-001",
        "partName": "History Test Part",
        "batchNumber": "B-TEST-001",
        "status": "DRAFT"
      }
    }
  ]
}
```

**Verification:**
- Status code: 200 OK
- Response is valid JSON
- All events have required fields
- Timestamps are ISO 8601 format
- Events are sorted chronologically

#### Authentication Test
```bash
curl -X GET "http://localhost:5001/api/sks/history/session/SESSION_ID"
# No Authorization header
```

**Expected Response:**
```json
{
  "error": "Access token is required"
}
```

**Verification:**
- Status code: 401 Unauthorized
- Error message is clear

---

## Browser DevTools Testing

### Network Tab

**Steps:**
1. Open DevTools (F12)
2. Go to Network tab
3. Click History tab
4. Find request to `/api/sks/history/session/...`

**Verification:**
- Request method: GET
- Status: 200 OK
- Response time: < 2 seconds
- Response size: Reasonable (not MB for small session)
- Authorization header present

### Console Tab

**Steps:**
1. Open DevTools (F12)
2. Go to Console tab
3. Navigate through History feature

**Verification:**
- No red errors
- No unhandled promise rejections
- API calls logged (if debug enabled)
- Component renders without warnings

### React DevTools

**Steps:**
1. Install React DevTools extension
2. Open React tab
3. Find `SksHistoryPanel` component

**Verification:**
- Props: sessionId is set
- State: historyData populated
- No unnecessary re-renders
- No memory leaks

---

## Common Issues & Solutions

### Issue: History tab doesn't appear
**Solution:** 
- Check `SksWorkspaceNavigation.tsx` has History section
- Verify `SksWorkspaceSection` type includes 'history'
- Rebuild frontend: `npm run build`

### Issue: "Failed to fetch history" error
**Solution:**
- Check backend is running on port 5001
- Verify authentication token is valid
- Check backend logs for errors
- Verify session ID is correct

### Issue: Empty timeline (but events should exist)
**Solution:**
- Check database has events in tables
- Verify sessionId matches workspace
- Check filters aren't hiding all events
- Look for backend errors in console

### Issue: Events in wrong order
**Solution:**
- Check database timestamps are correct
- Verify sort logic in controller
- Check timezone issues (UTC vs local)

### Issue: Performance is slow
**Solution:**
- Check number of events (may need pagination)
- Optimize database queries (add indexes)
- Consider virtual scrolling for large lists
- Profile with React DevTools Profiler

---

## Test Checklist

Use this checklist to track testing progress:

- [ ] Test 1: Empty History
- [ ] Test 2: Basic Session History
- [ ] Test 3: Balloon Creation Events
- [ ] Test 4: Measurement Recording Events
- [ ] Test 5: Engineering Analysis Events
- [ ] Test 6: Review Events
- [ ] Test 7: Report Generation Events
- [ ] Test 8: Collaborator Events
- [ ] Test 9: Filter by Phase
- [ ] Test 10: Filter by Actor
- [ ] Test 11: Combined Filters
- [ ] Test 12: Chronological Order
- [ ] Test 13: Error Handling
- [ ] Test 14: Loading State
- [ ] Test 15: Performance Test
- [ ] API Test: Get Session History
- [ ] API Test: Authentication
- [ ] DevTools: Network Tab
- [ ] DevTools: Console Tab
- [ ] DevTools: React Components

**All tests passing:** ✅ Feature is production-ready  
**Some tests failing:** ⚠️ Review implementation  
**Many tests failing:** ❌ Debug and fix issues

---

## Reporting Issues

When reporting issues, include:

1. **Test scenario** (which test failed)
2. **Steps to reproduce**
3. **Expected result**
4. **Actual result**
5. **Screenshots** (if UI issue)
6. **Browser console errors**
7. **Backend logs** (if API issue)
8. **Environment details** (OS, browser, versions)

Example issue report:
```
Test: Test 9 - Filter by Phase
Steps: 
1. Created session with 10 events
2. Clicked History tab
3. Selected "Balloon Created" filter
Expected: Only 3 balloon events show
Actual: All 10 events still visible
Browser: Chrome 120 on Windows 11
Console: No errors
Screenshot: [attached]
```

---

## Success Criteria

The feature is ready for production when:

✅ All 15 tests pass  
✅ No console errors  
✅ Performance is acceptable (< 2s load for typical session)  
✅ All 9 event types render correctly  
✅ Filters work as expected  
✅ Error states display gracefully  
✅ Authentication is enforced  
✅ Timeline is responsive on mobile  
✅ Accessibility requirements met  
✅ Code passes peer review  

---

## Next Steps After Testing

1. **Document any bugs found** → Create GitHub issues
2. **Gather user feedback** → Schedule demo with stakeholders
3. **Performance profiling** → Optimize if needed
4. **Accessibility audit** → Test with screen readers
5. **Cross-browser testing** → Test on Firefox, Safari, Edge
6. **Mobile testing** → Test on actual devices
7. **Load testing** → Test with sessions having 500+ events
8. **Security review** → Verify authorization checks
9. **Deployment planning** → Prepare production rollout
10. **User training** → Create tutorial videos

Good luck with testing! 🚀
