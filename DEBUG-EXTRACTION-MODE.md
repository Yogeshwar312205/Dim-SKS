# Debug: Why AI Extraction Mode is Being Used

**Issue:** Logs show AI extraction is being forced even though frontend should be using 'auto'

---

## Check Frontend Extraction Mode

1. **Open your browser DevTools** (F12)
2. **Go to Network tab**
3. **Try the engineering analysis request**
4. **Find the request** to `/api/sks/workspaces/session/.../analysis-runs`
5. **Check the payload:**

Should see:
```json
{
  "pageNumber": 1,
  "extractionMode": "auto"  // Check this value!
}
```

If it shows `"extractionMode": "ai"`, that's the problem!

---

## Fix Frontend

If extraction mode is 'ai', the frontend dropdown might be set wrong. Check:

**File:** `frontend/src/components/Sks/SksEngineeringAnalysisPanel.tsx`

**Line ~15:**
```typescript
const [extractionMode, setExtractionMode] = useState('auto');  // Should be 'auto'
```

Make sure it's NOT:
```typescript
const [extractionMode, setExtractionMode] = useState('ai');  // ❌ Wrong!
```

---

## Alternative: Force OCR Mode

If the frontend keeps using 'ai', you can temporarily force 'auto' in the backend:

**File:** `backend/src/controllers/sksEngineeringAnalysisController.ts`

**Find line ~203:**
```typescript
const extractionMode = req.body?.extractionMode ?? 'auto';
```

**Change to:**
```typescript
const extractionMode = 'auto';  // Force OCR mode, ignore frontend
```

This will ignore whatever the frontend sends and always use 'auto' (OCR + classification).

---

## Test After Fix

After fixing, your logs should show:
```
INFO: "POST /api/pdf/extract-all HTTP/1.1" 200 OK
  ✓ OCR extraction (not AI tiles)
  ✓ 15 dimensions found

INFO: "POST /api/engineering/analyze HTTP/1.1" 200 OK
  ✓ 1 Gemini call for classification
  ✓ Results returned
```

NO MORE:
- ❌ `🤖 [AI Analysis Mode] Forcing Gemini Vision extraction`
- ❌ `🗺️ [Smart Router] Drawing Edge Density: 0.1145 -> Slicing into 3x3 Grid`
- ❌ `🚀 [Gemini AI] Launching 9 concurrent vision tile requests...`
- ❌ `🔄 [Vision Fallback] 429 on tile X`

---

## Quick Backend Fix (Recommended)

Since we know OCR works and AI extraction causes rate limits, just force 'auto' mode:

```bash
cd d:\Dim-SKS\backend\src\controllers
# Edit sksEngineeringAnalysisController.ts
# Line 203: const extractionMode = 'auto';  // Force this

cd d:\Dim-SKS\backend
npm run build
# Restart backend
```

This guarantees OCR extraction is used regardless of what frontend sends.

---
