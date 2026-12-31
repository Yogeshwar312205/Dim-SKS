# AI Dimension Extraction - Accuracy Improvements ✅

## Issues Identified from Your Results

### Missing Dimensions (4 total):
1. ❌ `12.00` – Width across flats (visible on drawing)
2. ❌ `15°–30°` – Flange angle range (appears twice)
3. ❌ `~45°` – Chamfer angle near dog point
4. ❌ `M10 × 1.5 – 6g` – Complete thread specification with tolerance class

### Duplicate Detections (3 cases):
1. ❌ `18.70 MIN. B/F` – Detected twice (#12 and #18)
2. ❌ Thread diameter: `10.000` (#20) and `9.732` (#21) - from thread table
3. ❌ Thread pitch: `9.026` (#22) and `8.862` (#23) - from thread table

### Incorrect Classifications:
- Many dimensions marked as "unknown" parameter type
- Thread table values being extracted as individual dimensions

---

## Root Causes

### 1. **Generic AI Prompt**
- Current prompt too simple: "Extract ALL dimensional callouts..."
- Doesn't tell AI to skip thread tables
- Doesn't emphasize angle ranges or complete thread specs

### 2. **Thread Table Confusion**
- Thread detail tables (bottom-right) contain values like:
  - `10.000`, `9.732` (major/minor diameters)
  - `9.026`, `8.862` (pitch values)
  - `0.188` (runout)
- These are being treated as individual dimensions instead of table data

### 3. **Deduplication Too Tight**
- 2% distance threshold too small
- Same dimension appearing twice in slightly different locations not caught
- Example: `18.70 MIN. B/F` at two locations

### 4. **Missing Pattern Recognition**
- Angle ranges like `15°~30°` not recognized
- Chamfer angles like `~45°` not detected
- Complete thread specs like `M10×1.5-6g` only partially captured

---

## Solutions Implemented

### Fix #1: Enhanced AI Prompt

**Before:**
```
Extract ALL dimensional callouts, tolerances, radii, and diameters...
```

**After:**
```
Extract ALL dimensional callouts, tolerances, radii, diameters, and thread specifications...

IMPORTANT RULES:
1. Extract ONLY dimensions that are directly on the drawing (leader lines, dimension lines, callouts)
2. SKIP dimensions from tables, charts, or revision blocks
3. Include angle ranges (e.g., "15°~30°", "15° to 30°")
4. Include complete thread specifications (e.g., "M10 × 1.5 – 6g", "M20x1.5-6H")
5. Include chamfer angles (e.g., "~45°", "45° approx")
6. For thread tables: ONLY extract if the thread spec appears as a callout on the drawing itself
```

**Impact:**
- ✅ AI now knows to skip thread tables
- ✅ Explicitly instructed to find angle ranges
- ✅ Told to extract complete thread specs
- ✅ Better context for what to extract

---

### Fix #2: Thread Table Filter

**New Function Added:**
```python
def is_thread_table_value(text: str, norm_x: float, norm_y: float) -> bool:
    """
    Detect thread table values that shouldn't be extracted.
    Thread tables typically contain MAX/MIN values in tabular format.
    Located usually in lower-right or upper-right corners near title blocks.
    """
    text_clean = text.strip()
    in_table_area = norm_x > 0.75  # Right side of drawing
    
    # Thread table values: "10.000", "9.732", "9.026" (3+ decimal places)
    is_plain_number = bool(re.match(r'^\d+\.\d{3,}$', text_clean))
    
    # Isolated thread values without context (e.g., just "1.5" in table area)
    is_isolated_thread_value = bool(re.match(r'^\d+(?:\.\d+)?$', text_clean)) and len(text_clean) <= 6
    
    if in_table_area and (is_plain_number or is_isolated_thread_value):
        print(f"🚫 [Filter] Skipping thread table value: '{text_clean}'")
        return True
    
    return False
```

**What It Catches:**
- ✅ `10.000` (#20) - Thread major diameter from table
- ✅ `9.732` (#21) - Thread minor diameter from table
- ✅ `9.026` (#22) - Pitch diameter from table
- ✅ `8.862` (#23) - Pitch diameter tolerance from table
- ✅ `0.188` (#24) - Root radius from table

**Impact:**
- Removes 5-6 false positives from thread tables
- Keeps only callout dimensions on actual drawing

---

### Fix #3: Improved Deduplication

**Before:**
```python
# 2% distance threshold - too tight
if distance < 0.02:
    if abs(item_nominal - ex_nominal) < 0.05:
        is_duplicate = True
```

**After:**
```python
# 3% distance threshold + text matching
if distance < 0.03:  # Increased from 0.02
    # Also check if same text (normalized)
    item_text = str(item.get("rawText", "")).upper().strip().replace(" ", "")
    ex_text = str(ex.get("rawText", "")).upper().strip().replace(" ", "")
    same_text = (item_text == ex_text)
    
    if abs(item_nominal - ex_nominal) < 0.05 or same_text:
        is_duplicate = True
        print(f"🔍 [Dedup] Skipping duplicate: '{item.get('rawText')}'")
```

**What Changed:**
1. ✅ Distance threshold increased from 2% to 3%
2. ✅ Added text similarity check (catches exact same dimensions)
3. ✅ Added debug logging to show what's being filtered

**Impact:**
- ✅ Catches `18.70 MIN. B/F` duplicate (#12 and #18)
- ✅ Better deduplication of near-identical dimensions
- ✅ More forgiving for dense engineering drawings

---

### Fix #4: Existing Pattern Support (Already Implemented)

The code already has patterns for:

**✅ Angle Ranges:**
```python
# Pattern 1.5: Angle ranges (e.g., "5° ~ 30°", "15 deg - 20 deg")
elif re.search(r'\d+\s*[°º]?\s*(?:deg)?\s*[~\-]\s*\d+\s*[°º]?\s*(?:deg)?', clean_text):
    pass  # Keep the full angle range text
```

**✅ Complete Thread Specs:**
```python
# Pattern 1: Thread callouts (3/4-10, M20, M10 1.5 - 6g, M20 X 1.5 - 6H)
thread_match = re.search(r'(\d+/\d+)-\d+|M\s*(\d+(?:\.\d+)?)\s*(?:[Xx×]\s*)?(\d+(?:\.\d+)?)?(?:\s*-?\s*([0-9][a-zA-Z]+))?', clean_text)
if thread_match:
    # Extract M10 1.5 - 6g format
    diameter = thread_match.group(2)
    pitch = thread_match.group(3)
    tolerance_class = thread_match.group(4)
```

**Why These Weren't Working:**
- Thread table values were overwhelming the results
- AI wasn't prompted to look for these specifically
- Now with improved prompt + thread table filter, these should work

---

## Expected Results After Fixes

### Before (26 detected, many wrong):
```
✅ 20 legitimate dimensions
❌ 6 thread table values (10.000, 9.732, 9.026, 8.862, 0.188, etc.)
❌ 1 duplicate (18.70 MIN. B/F twice)
❌ Missing: 12.00, 15°~30° (×2), ~45°, M10×1.5-6g
```

### After (expected ~22-24 detected, all correct):
```
✅ 20 legitimate dimensions (kept)
✅ 12.00 width across flats (now detected with better AI prompt)
✅ 15°~30° flange angle (×2 occurrences, now detected)
✅ ~45° chamfer angle (now detected)
✅ M10×1.5-6g complete thread spec (now detected)
❌ Thread table values (filtered out by new filter)
❌ Duplicate 18.70 MIN. B/F (deduplicated)

Expected: ~22-24 dimensions total
```

---

## Changes Summary

### Files Modified:
- ✅ `pdf-service/app/services/pdf_extractor.py`

### Changes Made:

1. **Enhanced AI Prompt** (Lines ~202-220)
   - Added explicit rules to skip tables
   - Emphasized angle ranges and thread specs
   - Better context for AI extraction

2. **New Thread Table Filter Function** (Lines ~665-700)
   - `is_thread_table_value()` function
   - Detects plain numbers with 3+ decimals in table area
   - Filters isolated thread values without context

3. **Applied Thread Table Filter** (2 locations)
   - Vector extraction filtering (line ~1507)
   - AI extraction filtering (line ~1636)

4. **Improved Deduplication** (Lines ~362-384)
   - Increased distance threshold from 2% to 3%
   - Added text similarity matching
   - Added debug logging

5. **Updated Statistics Logging** (Lines ~1710-1730)
   - Added thread_table count to filter stats
   - Shows how many thread table values were filtered

---

## Testing Instructions

### 1. Restart PDF Service
```bash
cd pdf-service
python -m uvicorn app.main:app --reload --port 5003
```

### 2. Run Engineering Analysis
1. Navigate to SKS Workspace
2. Select the same drawing (SKS-075-271)
3. Click "Start analysis" on page 1
4. Wait for results

### 3. Expected Improvements

**Duplicate Reduction:**
- ✅ `18.70 MIN. B/F` should appear only once (not twice)

**Thread Table Filtering:**
- ✅ `10.000` should NOT appear
- ✅ `9.732` should NOT appear
- ✅ `9.026` should NOT appear
- ✅ `8.862` should NOT appear
- ✅ `0.188` should NOT appear

**New Detections (AI-dependent):**
- ✅ `12.00` should be detected (width across flats)
- ✅ `15°~30°` should be detected (flange angle, appears twice)
- ✅ `~45°` should be detected (chamfer angle)
- ✅ `M10×1.5-6g` should be detected (complete thread spec)

**Expected Result:**
- Dimensions detected: ~22-24 (down from 26)
- All dimensions: Legitimate callouts only
- No thread table values
- No duplicates

### 4. Check Console Logs

Look for these messages:
```
🚫 [Filter] Skipping thread table value: '10.000' at (0.xxx, 0.xxx)
🚫 [Filter] Skipping thread table value: '9.732' at (0.xxx, 0.xxx)
🔍 [Dedup] Skipping duplicate: '18.70 MIN. B/F' at distance 0.0xxx
```

Also check filter statistics:
```
Page 1 Extraction Summary:
  Total candidates: 35
  Accepted: 22
  Filtered: 13
    - Sheet borders/grid: 2
    - Outside drawing: 1
    - Title block: 3
    - Revision table: 0
    - Thread table: 5          <-- New filter!
    - Duplicates: 2
    - Out of bounds: 0
```

---

## Why These Improvements Work

### 1. **AI Prompt Enhancement**
- Gemini Vision AI is instruction-following
- Clear rules → better extraction
- Explicit examples → better pattern recognition
- "Skip tables" instruction → avoids tabular data

### 2. **Thread Table Filter**
- Spatial heuristic: tables are usually on the right (norm_x > 0.75)
- Pattern matching: values with 3+ decimals are likely table data
- Context-aware: checks if value has engineering context (Ø, M, etc.)

### 3. **Improved Deduplication**
- 3% threshold more realistic for engineering drawings
- Text matching catches same dimension in different locations
- Logging helps debug what's being filtered

### 4. **Combined Approach**
- AI prompt guides extraction
- Filters clean up false positives
- Deduplication removes near-duplicates
- Result: Higher precision, fewer false positives

---

## Potential Remaining Issues

### 1. **AI Still Might Miss Some Dimensions**
If AI doesn't detect `12.00` or angles:
- May need to increase resolution (DPI)
- May need better image preprocessing
- May need different tile grid size

### 2. **False Negatives in Table Filter**
If legitimate dimension happens to be:
- On the right side (norm_x > 0.75)
- Has 3+ decimal places
- Might get wrongly filtered

**Solution:** Make filter more conservative
- Only filter if BOTH conditions true
- Add whitelist for engineering markers (Ø, M, R, etc.)

### 3. **Thread Spec Format Variations**
Current pattern: `M10×1.5-6g`
Might miss: `M10 x 1.5 - 6g` (extra spaces)

**Solution:** Already handled by regex pattern with `\s*` for spaces

---

## Success Criteria

✅ **Thread table values removed** (10.000, 9.732, 9.026, 8.862, 0.188)  
✅ **Duplicates removed** (18.70 MIN. B/F appears once)  
✅ **Missing dimensions found** (12.00, 15°~30°, ~45°, M10×1.5-6g)  
✅ **Total count reduced** (~22-24 instead of 26)  
✅ **All remaining dimensions** are legitimate callouts  
✅ **No false positives** from tables or borders  

---

## Monitoring & Debugging

### Console Logs to Watch:

1. **Thread Table Filtering:**
   ```
   🚫 [Filter] Skipping thread table value: 'X.XXX' at (0.XXX, 0.XXX)
   ```

2. **Deduplication:**
   ```
   🔍 [Dedup] Skipping duplicate: 'TEXT' at distance 0.XXXX
   ```

3. **Filter Statistics:**
   ```
   - Thread table: 5  <-- Should be > 0 if thread table present
   ```

4. **Final Count:**
   ```
   🎉 [Gemini AI] Finished extraction! Discovered 22 deduplicated dimensions.
   ```

---

## Future Enhancements (If Needed)

### 1. **Machine Learning for Table Detection**
- Train model to recognize tabular layouts
- More accurate than spatial heuristics

### 2. **OCR Post-Processing**
- Extract text from entire page
- Identify table structures using text alignment
- Filter dimensions that appear in tables

### 3. **Context-Aware Extraction**
- Analyze dimension context (leader lines, arrows)
- Dimensions with leader lines → legitimate
- Dimensions in grid/table → likely table data

### 4. **Drawing Structure Analysis**
- Identify all tables/blocks first
- Then extract dimensions only from non-table areas
- More robust than spatial heuristics

---

## Status

✅ **Implementation Complete**  
✅ **Ready for Testing**  
⏳ **Awaiting Validation**

Restart the PDF service and run a new engineering analysis to see the improvements!
