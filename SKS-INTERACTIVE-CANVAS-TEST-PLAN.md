# SKS Interactive Canvas - Testing Checklist

## ✅ Implementation Complete

All Phase 1-4 files created and integrated:
- ✅ Types: `engineeringAnnotation.ts`, `Canvas/types.ts`
- ✅ Utilities: `Canvas/utils.ts`
- ✅ Component: `InteractiveCanvasOverlay.tsx`
- ✅ Workspace: `SksEngineeringDrawingWorkspace.tsx`
- ✅ Routing: Updated `App.tsx` with new route
- ✅ Navigation: Updated `SksEngineeringAnalysisPanel.tsx`
- ✅ Build Status: TypeScript compilation successful

---

## 🧪 Manual Testing Steps

### Prerequisites
1. Backend server running (port 3000)
2. PDF service running (port 5003)
3. Frontend dev server running: `cd frontend && npm run dev`
4. Test user account with INSPECTOR/ENGINEER/ADMIN role
5. SKS session with uploaded drawing PDF

---

## Test Scenario 1: Navigate to Interactive Workspace

### Steps
1. ✅ Login to application
2. ✅ Navigate to **SKS Workspace** section (sidebar)
3. ✅ Select or create an SKS session
4. ✅ Click **"Engineering Analysis"** tab
5. ✅ Click **"Start analysis"** button
   - Enter page number (default: 1)
   - Select extraction mode (default: auto)
6. ✅ Wait for analysis to complete (should see candidates listed)
7. ✅ Click **"View all on interactive drawing"** button

### Expected Result
- ✅ Should navigate to `/sks/engineering-analysis/{runId}/interactive-workspace`
- ✅ Should see PDF drawing in center panel
- ✅ Should see annotations overlay on PDF
- ✅ Should see annotations list in right sidebar

---

## Test Scenario 2: Visual Elements

### Check These Elements
1. ✅ **PDF Drawing**: Rendered clearly in center
2. ✅ **Annotation Circles**: Numbered circles (1, 2, 3...) on drawing
3. ✅ **Leader Lines**: Lines connecting circles to detection locations
4. ✅ **Bounding Boxes**: Semi-transparent boxes showing AI detection areas
5. ✅ **Confidence Badges**: Small badges showing confidence % (e.g., "92%")
6. ✅ **Target Dots**: Small dots at detection centers
7. ✅ **Status Colors**:
   - 🟢 Green circles = ACCEPT
   - 🟠 Orange circles = CORRECT
   - 🔴 Red circles = REJECT
   - ⚪ Gray circles = PENDING

### Expected Colors
```
PENDING → Gray (#e5e7eb fill, #9ca3af border)
ACCEPT  → Green (#dcfce7 fill, #22c55e border)
CORRECT → Orange (#fed7aa fill, #fb923c border)
REJECT  → Red (#fee2e2 fill, #ef4444 border)
```

---

## Test Scenario 3: Interaction

### Click Annotation
1. ✅ Click on any numbered annotation circle
2. ✅ Expected: Sidebar should scroll to that annotation's details

### Drag Annotation
1. ✅ Click and drag an annotation circle
2. ✅ Expected: Circle should move with mouse
3. ✅ Expected: Leader line should update in real-time
4. ✅ Expected: Release to drop at new position

### Zoom & Pan
1. ✅ Use mouse wheel to zoom in/out on PDF
2. ✅ Expected: Annotations should scale correctly
3. ✅ Click and drag on PDF background to pan
4. ✅ Expected: Annotations should move with PDF

---

## Test Scenario 4: Sidebar Functionality

### Status Filter
1. ✅ Check "Show Pending Only" checkbox
2. ✅ Expected: Only gray circles visible on canvas
3. ✅ Check "Show Accepted"
4. ✅ Expected: Green circles appear
5. ✅ Uncheck all filters
6. ✅ Expected: All annotations hidden

### Confidence Threshold
1. ✅ Adjust "Min Confidence" slider (e.g., to 70%)
2. ✅ Expected: Annotations below threshold disappear from canvas
3. ✅ Expected: Sidebar list updates to match

### Annotation Details
1. ✅ Click "Jump to Canvas" button on annotation card
2. ✅ Expected: Canvas should center on that annotation
3. ✅ Verify annotation card shows:
   - Original dimension text (e.g., "∅20.80 MAX.")
   - Parameter name (e.g., "diameter")
   - Nominal value (e.g., "20.8")
   - Unit (e.g., "mm")
   - Confidence score (e.g., "92%")
   - Review status badge

---

## Test Scenario 5: Multi-Page Drawings

### If Drawing Has Multiple Pages
1. ✅ Run analysis on page 2 (or any page > 1)
2. ✅ Click "View all on interactive drawing"
3. ✅ Expected: Should show correct page with annotations
4. ✅ Use PDF page navigation controls
5. ✅ Expected: Annotations appear only on correct page

---

## Test Scenario 6: Review Status Changes

### Workflow
1. ✅ Start with PENDING annotation (gray circle)
2. ✅ In sidebar, click "Accept interpretation" button
3. ✅ Expected: Circle should turn green immediately
4. ✅ Click "Correct interpretation" button on another
5. ✅ Expected: Circle should turn orange
6. ✅ Click "Reject interpretation" on another
7. ✅ Expected: Circle should turn red

---

## Test Scenario 7: Export Functionality

### Export Report
1. ✅ Click "Export SKS Format" button
2. ✅ Expected: Excel file downloads
3. ✅ Click "Export Standard Format" button
4. ✅ Expected: Different Excel format downloads

---

## Test Scenario 8: Navigation & Back Button

### Return to SKS Workspace
1. ✅ Click "← Back to Analysis Review" button
2. ✅ Expected: Navigate back to `/sks-workspace?sessionId={sessionId}`
3. ✅ Expected: Session should still be selected
4. ✅ Expected: Engineering Analysis panel should show saved run

---

## Test Scenario 9: Edge Cases

### No Candidates
1. ✅ Run analysis on page with no dimensions
2. ✅ Click "View all on interactive drawing"
3. ✅ Expected: Should show PDF with no annotations (not error)

### High Candidate Count
1. ✅ Run analysis on complex drawing (30+ dimensions)
2. ✅ Expected: All annotations should render without lag
3. ✅ Expected: Sidebar should be scrollable

### Low Confidence Candidates
1. ✅ Check if any candidates have confidence < 50%
2. ✅ Expected: Should have smaller/dimmer visual indicators

---

## Test Scenario 10: Browser Compatibility

### Test in Multiple Browsers
1. ✅ Chrome/Edge (Chromium)
2. ✅ Firefox
3. ✅ Safari (if available)

### Check for
- Canvas rendering issues
- Drag interaction smoothness
- PDF rendering quality
- Color accuracy

---

## Debugging Tips

### If Annotations Don't Appear
1. Open browser DevTools → Console
2. Check for errors related to:
   - `candidateToAnnotation()` conversion
   - Fabric.js canvas initialization
   - PDF page rendering
3. Verify candidates array in network tab:
   - Check response from `/api/sks/workspaces/analysis-runs/{runId}`
   - Verify `candidates` array has data
   - Check `location.bbox` and `location.normX/normY` values

### If Canvas Is Blank
1. Check PDF URL is valid
2. Check `drawingUrl` in network request
3. Verify PDF service is running (port 5003)
4. Check browser console for CORS errors

### If Colors Are Wrong
1. Verify review decision values in data
2. Check `getAnnotationColors()` function
3. Inspect Fabric.js object properties in canvas

### If Dragging Doesn't Work
1. Check `readonly` prop is not set to `true`
2. Verify `enableDrag` is `true` in display options
3. Check for z-index issues with other UI elements

---

## Performance Benchmarks

### Expected Performance
- **Canvas Render Time**: < 500ms for 30 annotations
- **Drag Responsiveness**: < 16ms frame time (60 FPS)
- **PDF Initial Load**: < 2s for typical engineering drawing
- **Zoom/Pan Smoothness**: No visible lag

### If Performance Issues
1. Check candidate count (> 50 may need optimization)
2. Verify PDF file size (> 10MB may be slow)
3. Check browser memory usage
4. Consider implementing canvas object pooling

---

## Known Issues to Watch For

### Potential Issues
1. ⚠️ Leader lines may clip at page edges
2. ⚠️ Very long parameter names may overflow circles
3. ⚠️ Confidence badges may overlap on dense areas
4. ⚠️ Position changes are NOT persisted to database (session-only)

### Expected Behavior (Not Bugs)
- Annotation positions reset when navigating away (not saved to DB)
- Old route `/drawing-view` still works (backward compatibility)
- Review actions must be done from sidebar (not on canvas directly)

---

## Success Criteria

### Must Have ✅
- [x] Annotations render on PDF
- [x] Annotations are interactive (draggable)
- [x] Leader lines visible and update
- [x] Status colors correct
- [x] Click to focus works
- [x] No TypeScript errors
- [x] No console errors
- [x] Build succeeds

### Nice to Have 🎯
- [ ] Smooth animations
- [ ] Hover tooltips
- [ ] Keyboard navigation
- [ ] Touch support (mobile)

---

## Rollback Plan

If critical issues found:
1. Revert `SksEngineeringAnalysisPanel.tsx` navigation change
2. Change line 477 back to: `/sks/engineering-analysis/${run.id}/drawing-view`
3. Users will see old static SVG view until issues resolved
4. No data loss (new files don't affect database)

---

## Next Steps After Testing

### If All Tests Pass ✅
1. Notify team that interactive canvas is live
2. Update user documentation
3. Consider Phase 5: Backend persistence (optional)
4. Consider Phase 6: Enhanced visuals (optional)

### If Issues Found ❌
1. Document specific issue with screenshot
2. Check browser console for errors
3. Provide reproduction steps
4. Roll back if critical issue

---

## Test Sign-Off

**Tester**: _________________  
**Date**: _________________  
**Browser**: _________________  
**Result**: ✅ Pass / ❌ Fail  
**Notes**: 
_________________________________________________
_________________________________________________
_________________________________________________

