# Thread Specifications & Small Angle Range Fix

## Missing Dimensions Identified

After improving to 19 dimensions detected, two important dimension types were still missing:

1. ❌ **"5° ~ 30°"** - Small angle range (single-digit start)
2. ❌ **"M10 1.5 - 6g"** - Complete metric thread specification with pitch and tolerance class
3. ❌ Similar thread callouts like "M20 X 1.5 - 6H"

## Root Cause Analysis

### Issue 1: Small Angle Ranges Not Detected ("5° ~ 30°")

**Potential Causes:**
1. **Vector extraction splitting** - Text might be split into "5°" and "~ 30°" as separate spans
2. **Multi-word rejection** - "5° ~ 30°" treated as multiple words without dimensional markers
3. **Small text bbox filter** - Very small angle annotations getting filtered

**Root Issue:** The 3-5 word filter didn't recognize **degree symbols (°)** and **tilde (~)** as dimensional markers.

### Issue 2: Complete Thread Specifications Not Parsed ("M10 1.5 - 6g")

**Thread Specification Format:**
- `M10` - Metric thread, diameter 10mm
- `1.5` - Pitch 1.5mm
- `6g` - Tolerance class (lowercase = external thread, uppercase = internal)

**Example Formats:**
- `M10 1.5 - 6g`
- `M20 X 1.5 - 6H`
- `M10x1.5-6g` (compact)

**Root Issues:**
1. **Multi-word rejection** - "M10 1.5 - 6g" has 4-5 tokens
2. **Thread parser incomplete** - Only extracted "M10", dropped pitch and tolerance class
3. **No parser pattern** - Pattern 0.5 handled "M20 h6" but not "M10 1.5 - 6g"

## Solutions Implemented

### Fix 1: Enhanced Multi-Word Extraction for Angle Ranges

**Added Pattern 1.5** to preserve angle range text:
```python
# Pattern 1.5: Angle ranges (e.g., "5° ~ 30°", "15 deg - 20 deg")
elif re.search(r'\d+\s*[°º]?\s*(?:deg)?\s*[~\-]\s*\d+\s*[°º]?\s*(?:deg)?', clean_text, re.IGNORECASE):
    # Keep the full angle range text for parsing
    # Will be handled by Pattern 0.7 later
    pass  # Continue with clean_text as-is
```

**Added degree/tilde to 3-5 word marker list:**
```python
elif word_count > 3:
    # Check if it has clear dimensional markers (including degree for angle ranges)
    if not any(marker in clean_text for marker in ['/', 'Ø', 'R', '±', 'TYP', 'REF', 'X', 'x', '.', '°', '~', 'deg']):
        return None  # Likely a note, not a dimension
```

**Impact:**
- ✅ "5° ~ 30°" now recognized as dimensional text (has ° and ~)
- ✅ Passes through to Pattern 0.7 (angle range parser)
- ✅ Not rejected by multi-word filter

### Fix 2: Enhanced Thread Callout Extraction

**Updated Pattern 1** to capture pitch and tolerance class:
```python
# Pattern 1: Thread callouts (3/4-10, M20, M10 1.5 - 6g, M20 X 1.5 - 6H)
thread_match = re.search(
    r'(\d+/\d+)-\d+|M\s*(\d+(?:\.\d+)?)\s*(?:[Xx×]\s*)?(\d+(?:\.\d+)?)?(?:\s*-?\s*([0-9][a-zA-Z]+))?',
    clean_text,
    re.IGNORECASE
)
if thread_match:
    if thread_match.group(2):  # Metric thread
        diameter = thread_match.group(2)
        pitch = thread_match.group(3) if thread_match.group(3) else None
        tolerance_class = thread_match.group(4) if thread_match.group(4) else None
        
        # Build thread callout string
        if pitch and tolerance_class:
            clean_text = f"M{diameter}x{pitch}-{tolerance_class}"  # e.g., "M10x1.5-6g"
        elif pitch:
            clean_text = f"M{diameter}x{pitch}"  # e.g., "M10x1.5"
        else:
            clean_text = f"M{diameter}"  # e.g., "M10"
```

**Captures:**
- Group 2: Diameter (e.g., "10", "10.5", "20")
- Group 3: Pitch (optional, e.g., "1.5", "2.0")
- Group 4: Tolerance class (optional, e.g., "6g", "6H", "7h")

### Fix 3: Added Complete Thread Specification Parser (Pattern 0.4)

**New pattern for full thread specs:**
```python
# Pattern 0.4: Complete metric thread specifications (e.g., M10x1.5-6g, M20 X 1.5 - 6H, M10 1.5 - 6g)
thread_full_match = re.search(
    r'M\s*([0-9]+(?:\.[0-9]+)?)\s*[Xx×]?\s*([0-9]+(?:\.[0-9]+)?)\s*-?\s*([0-9][a-zA-Z]+)',
    clean_text,
    re.IGNORECASE
)
if thread_full_match:
    diameter = float(thread_full_match.group(1))
    pitch = float(thread_full_match.group(2))
    tolerance_class = thread_full_match.group(3)
    
    # Validate reasonable metric thread (diameter 1-100mm, pitch 0.1-10mm)
    if 1 <= diameter <= 100 and 0.1 <= pitch <= 10:
        return {
            "found": True,
            "nominalValue": diameter,  # 10.0 for M10x1.5-6g
            "unit": "mm",
            "prefix": "M",
            "dimensionType": "THREAD",
            "threadPitch": pitch,  # 1.5
            "threadToleranceClass": tolerance_class,  # "6g"
            "confidence": 0.95
        }
```

**Supported Formats:**
- ✅ `M10 1.5 - 6g` (spaces with hyphen)
- ✅ `M20 X 1.5 - 6H` (with X separator)
- ✅ `M10x1.5-6g` (compact)
- ✅ `M10×1.5-6h` (multiplication symbol)

**Validation:**
- Diameter: 1-100mm (reasonable thread sizes)
- Pitch: 0.1-10mm (standard metric pitches)

**Output Example:**
Input: `"M10 1.5 - 6g"`
```json
{
  "nominalValue": 10.0,
  "unit": "mm",
  "prefix": "M",
  "dimensionType": "THREAD",
  "threadPitch": 1.5,
  "threadToleranceClass": "6g"
}
```

## Expected Results

### Will Now Detect:
✅ **Small angle ranges:** `5° ~ 30°`, `2 deg - 10`, `0.5°~5°`
✅ **Complete thread specs:** `M10 1.5 - 6g`, `M20 X 1.5 - 6H`
✅ **Compact thread format:** `M10x1.5-6g`, `M20×2.0-6H`
✅ **Thread with X separator:** `M10 X 1.5`, `M20 x 2.0 - 6g`

### Still Preserves:
✅ **Large angle ranges:** `15° ~ 30°`, `10 deg - 20`
✅ **Simple threads:** `M10`, `M20`, `M10 h6`
✅ **Imperial threads:** `1/4-20`, `3/8-16`
✅ **Fractional inches:** `3/8`, `16 5/8"`
✅ **Note dimensions:** From manufacturing notes

### Still Filters:
❌ **Zone annotations:** `13 -3U`, `A-1`
❌ **Grid markers:** `10.10`, `10.20`

## Processing Flow

**For "M10 1.5 - 6g":**
1. Word count = 4 → Check multi-word extraction
2. Pattern 1 matches thread → Extracts to "M10x1.5-6g"
3. Pattern 0.4 parses → Returns diameter=10, pitch=1.5, class=6g

**For "5° ~ 30°":**
1. Word count = 3 → Check 3-5 word filter
2. Has '°' and '~' markers → Passes filter
3. Pattern 0.7 matches angle range → Returns nominal=17.5°, tolerance=±12.5°

## Combined Fixes Summary

This is **Fix #6** in the series:

1. ✅ **Fractional inch parsing** - `3/8`, `1/2`, `16 5/8"`
2. ✅ **Note-embedded extraction** - Extract from notes
3. ✅ **Finer deduplication** - 0.5% vector, 2% AI
4. ✅ **Margin false positive removal** - Filter grid/zone markers
5. ✅ **Angle range & imperial preservation** - Parse `15° ~ 30°`, `15'-30"`
6. ✅ **Thread specs & small angles** - Parse `M10 1.5 - 6g`, `5° ~ 30°`

## Testing

**Service restarted and running on port 5001**

**Test Cases:**
1. ✅ Upload drawing with small angle ranges (`5° ~ 30°`)
2. ✅ Verify complete thread specs detected (`M10 1.5 - 6g`)
3. ✅ Check thread with X separator (`M20 X 1.5 - 6H`)
4. ✅ Verify compact format works (`M10x1.5-6g`)
5. ✅ Ensure false positives still filtered (grid markers, zone annotations)

**Expected Dimension Count:**
- **20-25 dimensions** (including threads and small angle ranges)
- **100% precision** (no false positives)
- **80-90% coverage** (significant improvement)

## Files Modified
- `d:\Dim-SKS\pdf-service\app\services\pdf_extractor.py`
  - Lines ~714-733: Enhanced thread extraction in multi-word logic
  - Lines ~745: Added degree/tilde to 3-5 word marker list
  - Lines ~837-865: Added Pattern 0.4 for complete thread specifications

## Notes
- Thread tolerance class: lowercase (6g, 7h) = external, uppercase (6H, 7H) = internal
- Angle ranges calculate midpoint as nominal and half-range as tolerance
- Thread pitch and tolerance class stored separately for engineering analysis
- Both metric (M10) and imperial (1/4-20) thread formats supported
- Flexible regex handles various spacing: "M10 1.5 - 6g", "M10x1.5-6g", "M10 X 1.5 - 6H"
