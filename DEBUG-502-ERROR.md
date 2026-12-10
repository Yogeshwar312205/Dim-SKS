# Debugging 502 Bad Gateway Error

**Status:** Need to see actual error message from PDF service

---

## Current Situation

- ✅ PDF extraction works (200 OK, 15 dimensions extracted)
- ✅ 7 API keys loaded
- ✅ `gemini-4-hydrogen` model configured  
- ✅ `google-genai` package installed
- ❌ Engineering analysis returns 502 Bad Gateway

---

## Changes Made

1. **Reverted forced OCR mode** - Now respects frontend extraction mode choice
2. **Added detailed error logging** to engineering analysis endpoint
3. **Backend rebuilt**

---

## Next Steps

### 1. Restart PDF Service

The PDF service needs to be restarted to get the new error logging:

```bash
cd d:\Dim-SKS\pdf-service

# Stop current service (Ctrl+C)

# Restart with venv:
venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
```

### 2. Restart Backend

```bash
cd d:\Dim-SKS\backend
npm run dev
```

### 3. Try Engineering Analysis Again

Make the request and **watch the PDF service terminal** for error messages.

You should now see detailed error output like:
```
❌ [Engineering Analysis] Service error: [actual error message]
Traceback (most recent call last):
  ...
  [full error details]
```

### 4. Share the Error

Copy the **full error message and traceback** from the PDF service terminal so we can fix the actual problem.

---

## Likely Issues

Based on the 502 error, possible causes:

### 1. Gemini API Import/Call Error

The `google-genai` package might not be working correctly with `gemini-4-hydrogen`.

**Test:**
```bash
cd d:\Dim-SKS\pdf-service
venv\Scripts\python.exe -c "from google import genai; client = genai.Client(api_key='test'); print('OK')"
```

### 2. Model Name Invalid

`gemini-4-hydrogen` might not be recognized by the SDK.

**Try changing** `.env`:
```env
VISION_MODEL=gemini-2.0-flash-exp
```

### 3. API Response Format Changed

The new SDK might return responses in a different format than expected.

---

## Quick Test

Before trying full engineering analysis, test the Gemini API directly:

```bash
cd d:\Dim-SKS\pdf-service
venv\Scripts\python.exe test_engineering_gemini.py
```

This should either:
- ✅ Pass → Gemini API works, issue is elsewhere
- ❌ Fail → Shows exact Gemini API error

---

## Configuration Check

Verify your `.env` file has:

```env
GEMINI_API_KEYS=key1,key2,key3,key4,key5,key6,key7
VISION_MODEL=gemini-4-hydrogen
CONCURRENCY_LIMIT=1
```

---

## After Getting Error Message

Once you share the actual error from the PDF service logs, I can:
1. Identify the exact issue
2. Provide the specific fix
3. Test it works

The 502 is a generic "something went wrong" - we need the actual error details to fix it!

---
