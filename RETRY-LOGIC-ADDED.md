# Engineering Analysis - Retry Logic Added

**Date:** 2025-06-15  
**Status:** ✅ Retry logic with key rotation added for 503 errors

---

## Issue

Engineering analysis was failing with:
```
503 UNAVAILABLE: This model is currently experiencing high demand.
```

The AI extraction worked (23 dimensions), and the backend correctly sent them to engineering analysis, but the **Gemini API classification call** hit the 503 error.

---

## Fix Applied

Added **retry logic with exponential backoff and key rotation** to `engineering_intelligence.py`:

**Features:**
- ✅ **3 retries** for 503/429 errors
- ✅ **Exponential backoff:** 2s → 4s → 8s
- ✅ **API key rotation** after each failure
- ✅ **Detailed logging** showing retry attempts

**Code:**
```python
# Retry logic with key rotation for 503 errors
max_retries = 3
retry_count = 0
wait_time = 2.0

while retry_count <= max_retries:
    try:
        response = await asyncio.wait_for(...)
        break  # Success
    except Exception as exc:
        if '503' in str(exc) or 'high demand' in str(exc):
            retry_count += 1
            await asyncio.sleep(wait_time)
            rotate_key()  # Try different API key
            wait_time *= 2  # Exponential backoff
        else:
            raise  # Non-retryable error
```

---

## Expected Behavior

**Before (Failed):**
```
✅ AI extraction: 23 dimensions
❌ Engineering analysis: 503 error → immediate failure
```

**After (With Retries):**
```
✅ AI extraction: 23 dimensions
⏳ Engineering analysis: 503 error
   → Wait 2s, rotate key, retry
   → 503 error again
   → Wait 4s, rotate key, retry
   → Success! ✅
```

---

## Next Steps

### 1. Restart PDF Service

```bash
cd d:\Dim-SKS\pdf-service
# Stop service (Ctrl+C)
venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
```

### 2. Test Engineering Analysis

Try again. You should see logs like:
```
✅ [Gemini AI] Finished extraction! Discovered 23 dimensions
⏳ [Engineering Analysis] ServerError, waiting 2.0s before retry 1/3...
🔄 [Engineering Analysis] Rotated API key
✅ [Engineering Analysis] Classification successful
INFO: "POST /api/engineering/analyze HTTP/1.1" 200 OK
```

---

## If Still Fails After 3 Retries

The model is **heavily overloaded**. Options:

### Option 1: Wait and Retry Later
Gemini says "Spikes in demand are usually temporary" - wait 5-10 minutes and try again.

### Option 2: Try Different Model
Change `.env`:
```env
VISION_MODEL=gemini-2.0-flash-exp
# or
VISION_MODEL=gemini-1.5-flash
```

### Option 3: Add More API Keys
More keys = more chances of finding one that isn't rate limited:
```env
GEMINI_API_KEYS=key1,key2,key3,key4,key5,key6,key7,key8,key9,key10
```

### Option 4: Reduce Load
Space out requests more - wait 30 seconds between engineering analysis attempts.

---

## Configuration

**Current:**
- 7 API keys
- Model: `gemini-3.5-flash-lite` (experiencing high demand)
- Concurrency: 1
- Retries: 3 (new)
- Backoff: 2s → 4s → 8s (new)

---

## Summary

**Problem:** 503 errors from Gemini API during classification  
**Solution:** Retry with key rotation and exponential backoff  
**Retries:** 3 attempts with different API keys  
**Status:** ✅ **RESTART PDF SERVICE TO TEST**  

---
