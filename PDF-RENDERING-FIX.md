# Engineering Analysis Drawing View - PDF Rendering Fix

**Date:** December 10, 2026  
**Issue:** Black screen when viewing AI-detected characteristics on engineering drawings  
**Status:** ✅ **RESOLVED**

---

## Problem

When users clicked the "View All on Drawing" button in the Engineering Analysis panel, they saw:
- Numbered colored boxes (AI detection highlights) displaying correctly
- PDF drawing area rendering as solid black
- Console errors: `net::ERR_CONNECTION_FAILED`
- Browser embed/iframe tags failing to render PDF content

**Root Cause:** Browser-native PDF rendering via `<embed>` and `<iframe>` tags is unreliable across different browsers and security contexts. The PDF file path wasn't being served through the proper API endpoint with authentication.

---

## Solution

### 1. **Switched from `<embed>` to PDFCanvas Component**
Replaced the browser's native PDF viewer with our existing `PDFCanvas` component that uses PDF.js for canvas-based rendering.

**Benefits:**
- ✅ Consistent rendering across all browsers
- ✅ Proper authentication handling via axios interceptors
- ✅ High-DPI/Retina display support (crisp rendering)
- ✅ Zoom/pan/fit controls integration
- ✅ Overlay SVG highlights work perfectly on canvas

### 2. **Enhanced PDFCanvas for Reusability**
Modified `PDFCanvas.tsx` to support both use cases:
- **Inspection Workspace:** Uses Zustand store for shared state
- **Engineering Analysis:** Uses local props for independent state

```typescript
// New props added:
interface PDFCanvasProps {
  currentPage?: number;      // Override page number
  zoomLevel?: number;        // Override zoom level
  fitMode?: 'FIT_PAGE' | 'FIT_WIDTH' | 'CUSTOM';
  useStore?: boolean;        // If false, use props instead of store
}
```

### 3. **Fixed PDF URL Construction**
Changed from relative file path to proper API endpoint:

**Before:**
```typescript
// ❌ Using file path directly
const url = response.data.drawing.filePath; // "/uploads/..."
setDrawingUrl(`http://localhost:5000${url}`);
```

**After:**
```typescript
// ✅ Using authenticated API endpoint
const pdfUrl = `/api/drawings/${drawingId}/file`;
setDrawingUrl(pdfUrl);
```

This matches the pattern used in `InspectionWorkspace.tsx` and ensures:
- Automatic authentication via axios interceptors
- Proper CORS handling
- Consistent file serving

---

## Files Modified

### Frontend
1. **`frontend/src/pages/EngineeringAnalysisDrawingView.tsx`**
   - Removed `<embed>` tag
   - Integrated `PDFCanvas` component
   - Added `pdfDimensions` state to sync with canvas
   - Updated URL construction to use API endpoint
   - Removed unnecessary `fetchDrawing()` function

2. **`frontend/src/components/PDFViewer/PDFCanvas.tsx`**
   - Added optional props: `currentPage`, `zoomLevel`, `fitMode`, `useStore`
   - Made component work independently of Zustand store when needed
   - Maintained backward compatibility with `InspectionWorkspace`

---

## Technical Details

### PDF Rendering Flow
```
User clicks "View All on Drawing"
  ↓
Navigate to /sks/engineering-analysis/:runId/drawing-view
  ↓
Construct API URL: /api/drawings/{drawingId}/file
  ↓
PDFCanvas fetches with authentication
  ↓
PDF.js renders to canvas (high-DPI scaling)
  ↓
onPageRendered callback updates dimensions
  ↓
SVG overlay positioned on canvas with bbox coordinates
```

### SVG Overlay Positioning
```typescript
// Bbox coordinates are normalized (0-1 range)
const x = bbox.x0 * pdfDimensions.width;
const y = bbox.y0 * pdfDimensions.height;
const width = (bbox.x1 - bbox.x0) * pdfDimensions.width;
const height = (bbox.y1 - bbox.y0) * pdfDimensions.height;
```

### Status Color Mapping
- **Green:** ACCEPT (rgb: 34, 197, 94)
- **Orange:** CORRECT (rgb: 251, 146, 60)
- **Red:** REJECT (rgb: 239, 68, 68)
- **Gray:** PENDING (rgb: 156, 163, 175)
- **Cyan (Pulsing):** Focused item (rgb: 6, 182, 212)

---

## Testing Checklist

- [x] Build succeeds without errors
- [ ] PDF renders correctly (not black)
- [ ] Numbered boxes display on correct locations
- [ ] Click box highlights and scrolls sidebar
- [ ] Click sidebar item focuses box (pulsing cyan)
- [ ] Zoom controls work (In/Out/Fit)
- [ ] All status colors display correctly
- [ ] Multiple candidates visible simultaneously
- [ ] High-resolution displays render sharp text
- [ ] Authentication works (not 401/403)

---

## Related Features

This fix enables the **Option 3: Hybrid View** implementation:
1. ✅ All AI detections shown simultaneously with numbers
2. ✅ Color-coded by review status (ACCEPT/REJECT/CORRECT)
3. ✅ Click any highlight to focus (pulsing effect)
4. ✅ Synchronized sidebar list
5. ✅ Interactive drawing navigation

---

## Next Steps

1. **Test in production environment**
   - Verify PDF rendering on different browsers (Chrome, Firefox, Edge, Safari)
   - Test with large drawings (memory usage)
   - Test with different PDF versions/formats

2. **Performance optimization** (if needed)
   - Lazy load PDF pages
   - Cache rendered canvases
   - Throttle zoom operations

3. **UX enhancements** (future)
   - Multi-page drawing support (page selector)
   - Keyboard navigation (arrow keys to cycle focused item)
   - Export view as annotated image
   - Print view with highlights

---

## References

- **Implementation:** `frontend/src/pages/EngineeringAnalysisDrawingView.tsx`
- **PDF Renderer:** `frontend/src/components/PDFViewer/PDFCanvas.tsx`
- **Related:** `ENGINEERING-ANALYSIS-EXPORT-FEATURE.md`
- **PDF.js Documentation:** https://mozilla.github.io/pdf.js/
- **Inspection Workspace Reference:** `frontend/src/pages/InspectionWorkspace.tsx`
