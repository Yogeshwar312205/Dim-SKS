# Angle Range & Imperial Dimension Preservation Fix

## Issue
The margin false positive filter (Pattern 7) was **too aggressive** and removed legitimate dimensions:

**Incorrectly Filtered:**
- ❌ **"15° ~ 30°"** - Angle range dimension (legitimate)
- ❌ **"15 deg ~ 30"** - Angle range dimension (legitimate)
- ❌ **"15'-30""** - Imperial dimension (15 feet 30 inches - legitimate)

**Should Have Filtered:**
- ✅ **"13 -3U"** - Zone/grid annotation (margin annotation)
- ✅ **"A-1"**, **"ZONE-A"** - Grid markers (margin annotation)

## Root Cause

### Original Pattern 7 Logic (Too Broad)
```python
if near_any_edge:
    if '-' in text_clean and len(text_clean) <= 8:
        return True  # Filter anything with hyphen
    if "'" in text_clean and '-' in text_clean:
        return True  # Filter anything with apostrophe and hyphen
```

**Problem:**
- Filtered **ALL text with hyphens** near edges
- Caught legitimate dimensional ranges: `15° - 30°`, `15'-30"`
- Didn't distinguish between zone annotations and dimensions

### Missing Parser Support
The `parse_dimension_string()` function had **no support for angle ranges**:
- Could not parse: `15° ~ 30°`, `15 deg ~ 30`, `10°~20°`
- Angle ranges are common in engineering drawings for angular tolerances

## Solutions Implemented

### Fix 1: Refined Pattern 7 - Preserve Dimensional Ranges

**New Logic:**
```python
# Pattern 7: Zone/grid annotations with specific patterns near edges
if near_any_edge:
    if '-' in text_clean and len(text_clean) <= 8:
        # Check if it has degree symbols or units (angle/imperial dimensions)
        has_degree = '°' in text_clean or 'deg' in text_clean.lower()
        has_foot_or_inch = "'" in text_clean or '"' in text_clean
        has_tilde = '~' in text_clean  # Range indicator
        
        # If it's an angle or imperial dimension, preserve it
        if has_degree or has_foot_or_inch or has_tilde:
            return False  # Don't filter - it's a dimension
        
        # Otherwise, check if it has letters (zone markers)
        has_letters = any(c.isalpha() for c in text_clean.replace('deg', '').replace('DEG', ''))
        if has_letters:
            return True  # Filter as zone annotation
```

**Now Preserves:**
- ✅ **Angle ranges:** `15° ~ 30°`, `15 deg - 30` (has degree symbol/keyword)
- ✅ **Imperial dimensions:** `15'-30"` (has foot/inch marks)
- ✅ **Range indicators:** Any dimension with tilde (~)

**Still Filters:**
- ❌ **Zone annotations:** `13 -3U`, `A-1`, `ZONE-A` (has letters, no units)
- ❌ **Grid markers:** Text with hyphens and letters but no dimensional units

### Fix 2: Added Angle Range Parsing (Pattern 0.7)

**New Pattern Before Other Patterns:**
```python
# Pattern 0.7: Angle ranges with tilde (e.g., "15° ~ 30°", "15 deg ~ 30", "10°~20°")
angle_range_match = re.search(
    r'([0-9]+(?:\.[0-9]+)?)\s*[°º]?\s*(?:deg)?\s*[~\-]\s*([0-9]+(?:\.[0-9]+)?)\s*[°º]?\s*(?:deg)?',
    clean_text,
    re.IGNORECASE
)
if angle_range_match:
    angle_min = float(angle_range_match.group(1))
    angle_max = float(angle_range_match.group(2))
    
    # Validate reasonable angle range (0° to 360°)
    if 0 <= angle_min <= 360 and 0 <= angle_max <= 360 and angle_min < angle_max:
        nominal_angle = (angle_min + angle_max) / 2.0
        tolerance = (angle_max - angle_min) / 2.0
        
        return {
            "found": True,
            "nominalValue": nominal_angle,  # Midpoint: 22.5°
            "upperTolerance": tolerance,     # +7.5°
            "lowerTolerance": -tolerance,    # -7.5°
            "unit": "deg",
            "dimensionType": "ANGULAR",
            "rangeMin": angle_min,          # 15°
            "rangeMax": angle_max,          # 30°
            "confidence": 0.95
        }
```

**Supported Formats:**
- ✅ **With degree symbol:** `15° ~ 30°`, `10°-20°`, `15 ° ~ 30 °`
- ✅ **With "deg" keyword:** `15 deg ~ 30`, `10 deg - 20 deg`
- ✅ **Mixed:** `15° deg ~ 30 deg` (flexible regex)
- ✅ **Tight spacing:** `10°~20°` (no spaces)
- ✅ **With tilde or hyphen:** `~` or `-` as range separator

**Validation:**
- Range must be 0° to 360°
- Min must be < Max
- Calculates midpoint as nominal value
- Calculates half-range as tolerance

**Output Example:**
Input: `"15° ~ 30°"`
```json
{
  "nominalValue": 22.5,
  "upperTolerance": 7.5,
  "lowerTolerance": -7.5,
  "unit": "deg",
  "dimensionType": "ANGULAR",
  "rangeMin": 15.0,
  "rangeMax": 30.0
}
```

## Expected Results

### Will Now Detect:
✅ **Angle ranges:** `15° ~ 30°`, `10 deg - 20`, `15°~30°`
✅ **Imperial dimensions:** `15'-30"`, `10'-6"`
✅ **Range dimensions with tilde:** Any dimension with `~` separator
✅ **Mixed formats:** `15 ° deg ~ 30 deg` (flexible parsing)

### Will Still Filter:
❌ **Zone annotations:** `13 -3U`, `ZONE-A`, `A-1` (has letters, no dimensional units)
❌ **Decimal grid markers:** `10.10`, `10.20`, `10.30`
❌ **Signed margin notes:** `+1`, `-2`
❌ **Scale notations:** `1:1`, `2:1`

## Combined Fixes Summary

This is **Fix #5** in the series:

1. ✅ **Fractional inch parsing** - `3/8`, `1/2`, `16 5/8"`
2. ✅ **Note-embedded extraction** - Extract from notes
3. ✅ **Finer deduplication** - 0.5% vector, 2% AI
4. ✅ **Margin false positive removal** - Filter grid/zone markers
5. ✅ **Angle range & imperial preservation** - Parse `15° ~ 30°`, `15'-30"`

## Testing

**Service restarted and running on port 5001**

**Test Cases:**
1. ✅ Upload drawing with angle ranges (`15° ~ 30°`)
2. ✅ Verify angle dimensions appear in balloons
3. ✅ Verify imperial dimensions (`15'-30"`) preserved
4. ✅ Verify zone annotations (`13 -3U`) still filtered
5. ✅ Check decimal grid markers (`10.10`) still filtered

**Expected Dimension Count:**
- **15-18 dimensions** (including angle ranges)
- **100% precision** (no false positives)
- **70-85% coverage**

## Files Modified
- `d:\Dim-SKS\pdf-service\app\services\pdf_extractor.py`
  - Lines ~567-585: Refined Pattern 7 to preserve angle/imperial dimensions
  - Lines ~873-905: Added Pattern 0.7 for angle range parsing

## Notes
- Angle ranges use **midpoint as nominal** and **half-range as tolerance**
- Supports both `~` (tilde) and `-` (hyphen) as range separators
- Flexible regex handles various spacing and symbol combinations
- Imperial dimensions (`'` and `"`) preserved automatically
- Zone annotations require **letters without dimensional units** to be filtered
