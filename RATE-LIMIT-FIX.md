# Gemini Rate Limit Issues — Solution

**Date:** 2025-06-15  
**Status:** ⚠️ Working but hitting rate limits  
**Issue:** 429 (Too Many Requests) and 503 (Service Unavailable) errors from Gemini API

---

## What's Happening

Your logs show:
```
🔄 [Vision Fallback] 429 on tile X. Swapped API key -> retrying...
❌ [Vision Fallback] Error on tile 1: 503 UNAVAILABLE. 
{'error': {'code': 503, 'message': 'This model is currently experiencing high demand.'}}
🎉 [Gemini AI] Finished extraction! Discovered 0 deduplicated dimensions.
```

**Root Cause:**
1. Frontend is using **AI extraction mode** (force_ai=true)
2. This makes 9 concurrent Gemini API calls for tile-based OCR extraction
3. All 4 API keys hit rate limits (429) almost immediately
4. `gemini-4-hydrogen` model is experiencing high demand (503)
5. No dimensions extracted → Engineering analysis gets empty input → 422 error

---

## Solution Options

### Option 1: Use Existing OCR Results (RECOMMENDED) ✅

Your PDF extraction **already works** and returns 15 OCR dimensions:
```
UNIQUE OCR: '15.4 MIN' @ (0.054, 0.421)
UNIQUE OCR: '14.00 13.73' @ (0.161, 0.421)
...
Total candidates: 15
```

**Don't force AI extraction** — use these OCR results for engineering analysis!

**Changes needed:**
1. Remove `force_ai` or set `extractionMode: 'auto'` instead of `'ai'`
2. The PDF extraction will use OCR (which works) instead of Gemini tiles
3. Engineering analysis will use the 15 OCR results as input

### Option 2: Add More API Keys & Reduce Concurrency

If you need AI extraction:

1. **Add more API keys** to `.env`:
   ```env
   GEMINI_API_KEYS=key1,key2,key3,key4,key5,key6,key7,key8,key9,key10
   ```
   Each key has ~15 requests/minute, so 10 keys = 150 requests/minute

2. **Reduce concurrency** to 1 (already done):
   ```env
   CONCURRENCY_LIMIT=1
   ```
   This makes requests sequential instead of parallel (slower but more stable)

3. **Restart PDF service**

### Option 3: Use Different Model

Try `gemini-1.5-flash` instead of `gemini-4-hydrogen`:

```env
VISION_MODEL=gemini-1.5-flash
```

`gemini-1.5-flash` is:
- More stable (less high demand)
- Has higher rate limits
- Still experimental but more available

**However:** You mentioned `gemini-4-hydrogen` is the only model that works with your keys. If that's the case, stick with Option 1 (use OCR results).

---

## Recommended Fix (Option 1 Details)

### Understanding the Flow

**Current (Broken):**
```
Frontend → Backend → PDF Service
                     ↓
                     Gemini AI extraction (9 tiles)
                     ↓ (429 rate limits, 503 overloaded)
                     0 dimensions extracted
                     ↓
                     Engineering analysis (empty input)
                     ↓
                     422 Unprocessable Content
```

**Fixed:**
```
Frontend → Backend → PDF Service
                     ↓
                     OCR extraction (EasyOCR)
                     ↓ (works fine, no rate limits)
                     15 dimensions extracted
                     ↓
                     Engineering analysis (15 OCR candidates)
                     ↓ (1 Gemini call for classification)
                     200 OK with analysis results
```

### Where to Change

The issue is that your request is using `force_ai` mode. Check these files:

**Frontend:** `src/components/Sks/SksEngineeringAnalysisPanel.tsx`
Look for where the analysis request is made and check the `extractionMode` parameter.

**Should be:**
```typescript
{
  inspectionSessionId: sessionId,
  pageNumber: 1,
  extractionMode: 'auto'  // or 'vector' or 'non-vector', NOT 'ai'
}
```

**NOT:**
```typescript
{
  extractionMode: 'ai',  // This forces Gemini tile extraction
  forceAI: true
}
```

---

## Why This Works Better

| Aspect | AI Extraction (Current) | OCR + AI Analysis (Fixed) |
|--------|------------------------|---------------------------|
| **Gemini API Calls** | 9+ calls per page | 1 call per analysis |
| **Rate Limit Risk** | Very high (429/503) | Low |
| **Speed** | Slow (~30s with retries) | Fast (~5-10s) |
| **Reliability** | Unstable with limited keys | Stable |
| **Cost** | High API usage | Low API usage |
| **Quality** | Same (Gemini classifies dimensions) | Same (Gemini classifies dimensions) |

**Key insight:** The engineering analysis **doesn't need** Gemini to extract dimensions. It needs Gemini to **classify** already-extracted dimensions. Your OCR extraction already works perfectly for this!

---

## Configuration Summary

**Current .env (Updated):**
```env
GEMINI_API_KEYS=key1,key2,key3,key4  # Add more if you have them
VISION_MODEL=gemini-4-hydrogen
CONCURRENCY_LIMIT=1  # Reduced from 2
```

**After adding more keys:**
```env
GEMINI_API_KEYS=key1,key2,key3,key4,key5,key6,key7,key8  # 8+ recommended
VISION_MODEL=gemini-4-hydrogen
CONCURRENCY_LIMIT=1
```

---

## Testing

### Test 1: Verify OCR Extraction Works
Your logs already show this works:
```
INFO: 127.0.0.1:49671 - "POST /api/pdf/extract-all HTTP/1.1" 200 OK
```
✅ OCR extraction successful (15 dimensions)

### Test 2: Use OCR Results for Engineering Analysis
Change frontend to use `extractionMode: 'auto'` (not `'ai'`), then:

**Expected logs:**
```
INFO: "POST /api/pdf/extract-all HTTP/1.1" 200 OK
  ✓ 15 dimensions extracted via OCR
  
INFO: "POST /api/engineering/analyze HTTP/1.1" 200 OK
  ✓ 1 Gemini call to classify 15 candidates
  ✓ Analysis results returned
```

**NO MORE:**
- ❌ 9 tile requests
- ❌ 429 rate limit errors
- ❌ 503 overloaded errors
- ❌ 0 dimensions extracted

---

## Quick Fix Steps

1. **Stop trying to use AI extraction** — Your OCR works fine!

2. **Find where frontend calls engineering analysis:**
   ```bash
   cd d:\Dim-SKS\frontend\src
   # Search for 'extractionMode' or 'forceAI'
   ```

3. **Change to:**
   ```typescript
   extractionMode: 'auto'  // Let it use OCR
   ```

4. **Rebuild frontend:**
   ```bash
   cd d:\Dim-SKS\frontend
   npm run build
   ```

5. **Test again** — Should work without rate limits!

---

## Alternative: If You Must Use AI Extraction

If you absolutely need AI extraction (not just classification):

1. Get **10+ API keys** from https://aistudio.google.com/apikey
   (Free tier: 15 requests/min per key, so 10 keys = 150/min)

2. Add all keys to `.env`:
   ```env
   GEMINI_API_KEYS=k1,k2,k3,k4,k5,k6,k7,k8,k9,k10,k11,k12
   ```

3. Keep `CONCURRENCY_LIMIT=1`

4. Wait between requests (let rate limits reset)

---

## Summary

**Problem:** Forcing AI extraction with limited API keys causes rate limits  
**Solution:** Use OCR extraction (which works) + AI classification (1 call)  
**Action:** Change `extractionMode` from `'ai'` to `'auto'` in frontend  
**Benefit:** No more rate limits, faster, more reliable  

Your system is **almost working** — you just need to stop forcing AI extraction when OCR already works!

---

**Updated:** 2025-06-15  
**Status:** ⚠️ Fix frontend extraction mode  
**Concurrency:** Reduced to 1  
**Recommendation:** Use OCR + AI classification (not AI extraction)  

---
