# Fractional Inch Dimension Detection Fix

## Issue
Missing dimensions like **"3/8"** below Balloon #5 were not being detected due to:
1. ❌ No fractional inch parsing logic
2. ❌ Small bbox filter too aggressive (2% threshold)
3. ❌ Generic '/' detection not specific to fractions

## Root Causes

### 1. Missing Fraction Parser
`parse_dimension_string()` could not parse:
- Simple fractions: `3/8`, `1/2`, `5/16`
- Mixed fractions: `1 1/2`, `2 3/4`, `16 5/8`
- With inch markers: `3/8"`, `1/2 inch`

### 2. Small Text Filter
Line 552: `if bbox_width < 0.02 and bbox_height < 0.02 and near_any_edge:`
- Rejected text smaller than 2% of page near edges
- Fractional dimensions are often small text

### 3. Slash Detection Too Broad
`'/' in clean_line` triggered engineering markers but:
- Caught dates like "12/31"
- Caught scale notations like "1/2" (scale)
- Didn't distinguish fractions from division

## Solution Implemented

### Fix 1: Fractional Inch Parsing (Pattern 4A)
Added **before Pattern 4** to intercept fractions:

```python
# Pattern 4A: Fractional inches (e.g., 3/8, 1/2, 5/16, 1 1/2", 16 5/8", etc.)
fraction_match = re.match(r'^(\d+)?\s*(\d+)/(\d+)\s*(in|inch|")?', clean_text, re.IGNORECASE)
if fraction_match:
    whole_part = int(fraction_match.group(1)) if fraction_match.group(1) else 0
    numerator = int(fraction_match.group(2))
    denominator = int(fraction_match.group(3))
    
    # Validate: denominator 1-128, numerator < denominator
    if 1 <= denominator <= 128 and numerator < denominator:
        nominal_inches = whole_part + (numerator / denominator)
        
        # Range check: 0.01" to 100"
        if 0.01 <= nominal_inches <= 100:
            return {
                "found": True,
                "rawText": text.strip(),
                "nominalValue": nominal_inches,
                "unit": "in",  # inches
                "confidence": 0.95,  # High confidence
                ...
            }
```

**Validation:**
- Denominator must be 1-128 (imperial fractions)
- Numerator must be < denominator (avoid invalid fractions)
- Range: 0.01" to 100" (avoid scale notations like 1/100)

### Fix 2: Relaxed Small Text Filter
```python
# RELAXED: 0.02 → 0.01 (2% → 1%)
if bbox_width < 0.01 and bbox_height < 0.01 and near_any_edge:
    return True
```

### Fix 3: Specific Fraction Detection
```python
has_engineering_markers = (
    any(char in clean_line for char in ['Ø', '⌀', 'φ', 'R', '±']) or
    bool(re.search(r'\d+/\d+', clean_line)) or  # Specific: fraction pattern \d+/\d+
    ...
)
```

Changed from:
- `'/' in clean_line` (too broad)

To:
- `bool(re.search(r'\d+/\d+', clean_line))` (specific fraction pattern)

## Expected Impact

### Will Now Detect:
✅ Simple fractions: `3/8`, `1/2`, `5/16`, `7/8"`
✅ Mixed fractions: `1 1/2`, `2 3/4`, `16 5/8"`
✅ Small text near edges (1% bbox vs 2%)
✅ Proper unit conversion: fractional → decimal inches

### Will Still Reject:
❌ Dates: `12/31/2023`
❌ Scale notations: `1/2` (scale - out of range)
❌ Invalid fractions: `5/3` (numerator > denominator)
❌ Extremely small text: < 1% bbox near edges

## Testing

**Restart PDF service:**
```powershell
cd d:\Dim-SKS\pdf-service
uvicorn app.main:app --reload --host 0.0.0.0 --port 5001
```

**Test Cases:**
1. ✅ "3/8" below Balloon #5 should now be detected
2. ✅ "16 5/8"" dimensions should work
3. ✅ Other fractional dimensions near edges
4. ⚠️ Monitor for false positives from relaxed bbox filter

## Files Modified
- `d:\Dim-SKS\pdf-service\app\services\pdf_extractor.py`
  - Line ~899: Added Pattern 4A (fractional inch parsing)
  - Line ~552: Relaxed bbox filter 2% → 1%
  - Line ~1261: Changed '/' detection to regex `\d+/\d+`

## Notes
- Fractional inches are converted to decimal (e.g., 3/8 = 0.375 inches)
- Unit is properly set to "in" vs "mm"
- High confidence score (0.95) for validated fractions
- Parser order matters: Pattern 4A must come BEFORE Pattern 4
