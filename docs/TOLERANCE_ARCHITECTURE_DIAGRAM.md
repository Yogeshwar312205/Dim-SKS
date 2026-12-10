# SKS Tolerance System - Architecture Diagram

## Current System (With Data Loss)

```
┌──────────────────────────────────────────────────────────────────────┐
│                         PDF DRAWING FILE                             │
│  "Drawing contains: 70.00 ±0.60, Ø40.00 +3.0, 15°~30°, 20 X"       │
└────────────────────────────┬─────────────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────────────┐
│                   VECTOR EXTRACTION (PyMuPDF)                        │
│  Extracts text spans with bounding boxes                             │
│  Output: [                                                           │
│    {text: "70.00 ±0.60", bbox: {x0:100, y0:200, x1:150, y1:210}},  │
│    {text: "Ø40.00 +3.0", bbox: {x0:200, y0:300, x1:250, y1:310}},  │
│    {text: "15°~30°", bbox: {x0:300, y0:400, x1:350, y1:410}},      │
│    {text: "20 X", bbox: {x0:400, y0:500, x1:450, y1:510}}          │
│  ]                                                                   │
└────────────────────────────┬─────────────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────────────┐
│          PDF_EXTRACTOR.PY::PARSE_DIMENSION_STRING()                  │
│                                                                      │
│  Input: "70.00 ±0.60"                                               │
│  ✅ PARSES TO:                                                      │
│     {                                                                │
│       nominalValue: 70.0,                                           │
│       upperTolerance: 0.60,                                         │
│       lowerTolerance: -0.60,                                        │
│       toleranceType: "BILATERAL",                                   │
│       unit: "mm",                                                   │
│       confidence: 0.95                                              │
│     }                                                                │
│                                                                      │
│  Input: "Ø40.00 +3.0"                                               │
│  ✅ PARSES TO:                                                      │
│     {                                                                │
│       nominalValue: 40.0,                                           │
│       upperTolerance: 3.0,                                          │
│       lowerTolerance: 0.0,                                          │
│       toleranceType: "UNILATERAL_PLUS",                             │
│       prefix: "Ø",                                                  │
│       dimensionType: "DIAMETER"                                     │
│     }                                                                │
│                                                                      │
│  Input: "15°~30°"                                                   │
│  ❌ NOT PARSED (pattern missing)                                   │
│     Returns: null or {found: false}                                 │
│                                                                      │
│  Input: "20 X"                                                      │
│  ⚠️ PARSES TO:                                                      │
│     {                                                                │
│       nominalValue: 20,                                             │
│       isIncomplete: true  (flag not currently set)                  │
│     }                                                                │
└────────────────────────────┬─────────────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────────────┐
│       ENGINEERING_INTELLIGENCE.PY::_MAKE_CANDIDATES()                │
│                                                                      │
│  ❌ DATA LOSS HAPPENS HERE!                                        │
│                                                                      │
│  Code:                                                               │
│    value = _candidate_value(candidate, text)   # Gets nominal only  │
│    unit = _candidate_unit(candidate, text)     # Gets unit only     │
│                                                                      │
│  Builds candidate with:                                              │
│    {                                                                 │
│      originalDimensionText: "70.00 ±0.60",  ✅ Preserved           │
│      value: 70.0,                            ✅ Stored              │
│      unit: "mm",                             ✅ Stored              │
│      // ❌ upperTolerance: LOST!                                   │
│      // ❌ lowerTolerance: LOST!                                   │
│      // ❌ toleranceType: LOST!                                    │
│      // ❌ dimensionType: LOST!                                    │
│      // ❌ prefix: LOST!                                           │
│    }                                                                 │
└────────────────────────────┬─────────────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────────────┐
│          GEMINI VISION AI CLASSIFICATION                             │
│  Receives candidates with location and bbox data                     │
│  Classifies into engineering parameters:                             │
│    - "70.00 ±0.60" → overall_length (confidence: 0.92)              │
│    - "Ø40.00 +3.0" → diameter (confidence: 0.88)                    │
│    - "15°~30°" → angle (confidence: 0.85)                           │
│    - "20 X" → unknown (confidence: 0.0)                             │
│                                                                      │
│  Returns classifications with explanations                           │
└────────────────────────────┬─────────────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────────────┐
│          DATABASE: ENGINEERINGANALYSISCANDIDATE TABLE                │
│                                                                      │
│  Record 1:                                                           │
│    originalDimensionText: "70.00 ±0.60"      ✅ Stored             │
│    normalizedParameterName: "overall_length" ✅ Stored             │
│    value: 70.0                                ✅ Stored             │
│    unit: "mm"                                 ✅ Stored             │
│    location: "{\"bbox\": {\"x0\": 100, ...}}" ⚠️ JSON text          │
│    viewReference: "SECTION A-A"              ✅ Stored             │
│    confidence: 0.92                          ✅ Stored             │
│    // ❌ NO upperTolerance field                                   │
│    // ❌ NO lowerTolerance field                                   │
│    // ❌ NO toleranceType field                                    │
│    // ❌ NO dimensionType field                                    │
│    // ❌ NO prefix field                                           │
│    // ❌ NO bboxX0, bboxY0, bboxX1, bboxY1 fields                  │
│    // ❌ NO normX, normY fields                                    │
│                                                                      │
│  Record 2:                                                           │
│    originalDimensionText: "Ø40.00 +3.0"                            │
│    value: 40.0            ❌ Lost "Ø" prefix, lost "+3.0" tolerance│
│                                                                      │
│  Record 3:                                                           │
│    originalDimensionText: "15°~30°"                                 │
│    value: null            ❌ Couldn't parse range                   │
│                                                                      │
│  Record 4:                                                           │
│    originalDimensionText: "20 X"                                    │
│    value: 20              ⚠️ Stored but should be marked incomplete│
└────────────────────────────┬─────────────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────────────┐
│                     FRONTEND DISPLAY                                 │
│                                                                      │
│  Candidate 1:                                                        │
│    Parameter: Overall Length                                         │
│    Value: 70.0 mm        ❌ Lost ±0.60 tolerance!                  │
│    Location: SECTION A-A (Page 1)                                   │
│    Original: "70.00 ±0.60"  ✅ Can show this, but not structured   │
│                                                                      │
│  Candidate 2:                                                        │
│    Parameter: Diameter                                               │
│    Value: 40.0 mm        ❌ Lost "Ø" prefix and +3.0 tolerance!    │
│    Location: unknown     ❌ Has bbox data but not displayed!        │
│    Original: "Ø40.00 +3.0"                                          │
│                                                                      │
│  Candidate 3:                                                        │
│    Parameter: Angle                                                  │
│    Value: (none)         ❌ Couldn't parse range!                   │
│    Location: unknown                                                 │
│    Original: "15°~30°"   ✅ Engineer can see this but not compute   │
│                                                                      │
│  Candidate 4:                                                        │
│    Parameter: Unknown                                                │
│    Value: 20 mm          ⚠️ Looks valid but is incomplete!          │
│    Location: Page 1 at (400, 500) ✅ Shows bbox (if implemented)   │
│    Original: "20 X"      ⚠️ No incomplete indicator!                │
└──────────────────────────────────────────────────────────────────────┘
```

## Improved System (After Implementation)

```
┌──────────────────────────────────────────────────────────────────────┐
│                         PDF DRAWING FILE                             │
│  "Drawing contains: 70.00 ±0.60, Ø40.00 +3.0, 15°~30°, 20 X"       │
└────────────────────────────┬─────────────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────────────┐
│          PDF_EXTRACTOR.PY::PARSE_DIMENSION_STRING()                  │
│                     (ENHANCED VERSION)                               │
│                                                                      │
│  Input: "70.00 ±0.60"                                               │
│  ✅ PARSES TO:                                                      │
│     {                                                                │
│       nominalValue: 70.0,                                           │
│       toleranceSymmetric: 0.60,          ← NEW FIELD               │
│       upperTolerance: 0.60,                                         │
│       lowerTolerance: -0.60,                                        │
│       toleranceType: "BILATERAL",         ← NEW FIELD               │
│       unit: "mm",                                                   │
│       dimensionType: "LINEAR",            ← NEW FIELD               │
│       confidence: 0.95                                              │
│     }                                                                │
│                                                                      │
│  Input: "Ø40.00 +3.0"                                               │
│  ✅ PARSES TO:                                                      │
│     {                                                                │
│       nominalValue: 40.0,                                           │
│       toleranceUpper: 3.0,                ← NEW FIELD               │
│       toleranceLower: 0.0,                ← EXPLICIT (not assumed)  │
│       toleranceType: "UNILATERAL_PLUS",   ← NEW FIELD               │
│       prefix: "Ø",                        ← NEW FIELD               │
│       dimensionType: "DIAMETER"           ← NEW FIELD               │
│     }                                                                │
│                                                                      │
│  Input: "15°~30°"                                                   │
│  ✅ NOW PARSES (NEW PATTERN):                                      │
│     {                                                                │
│       rangeMin: 15.0,                     ← NEW FIELD               │
│       rangeMax: 30.0,                     ← NEW FIELD               │
│       nominalValue: 22.5,  (midpoint)                               │
│       toleranceType: "RANGE",             ← NEW FIELD               │
│       unit: "deg"                                                   │
│     }                                                                │
│                                                                      │
│  Input: "20 X"                                                      │
│  ✅ PARSES WITH FLAG:                                               │
│     {                                                                │
│       nominalValue: 20,                                             │
│       isIncomplete: true,                 ← NEW FIELD               │
│       confidence: 0.5  (low)                                        │
│     }                                                                │
└────────────────────────────┬─────────────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────────────┐
│       ENGINEERING_INTELLIGENCE.PY::_MAKE_CANDIDATES()                │
│                     (ENHANCED VERSION)                               │
│                                                                      │
│  ✅ NO DATA LOSS - ALL FIELDS PASSED THROUGH!                      │
│                                                                      │
│  Code:                                                               │
│    parsed = parse_dimension_string(text, allow_small_nominal=True)  │
│    if parsed and parsed.get("found"):                               │
│      candidate.update({                                             │
│        "nominalValue": parsed.get("nominalValue"),                  │
│        "toleranceSymmetric": parsed.get("toleranceSymmetric"),      │
│        "toleranceUpper": parsed.get("toleranceUpper"),              │
│        "toleranceLower": parsed.get("toleranceLower"),              │
│        "rangeMin": parsed.get("rangeMin"),                          │
│        "rangeMax": parsed.get("rangeMax"),                          │
│        "toleranceType": parsed.get("toleranceType"),                │
│        "dimensionType": parsed.get("dimensionType"),                │
│        "prefix": parsed.get("prefix"),                              │
│        "isIncomplete": parsed.get("isIncomplete", False),           │
│        // ... and all location fields ...                           │
│      })                                                              │
│                                                                      │
│  Also extracts location data:                                        │
│    candidate.update({                                                │
│      "bboxX0": bbox.get("x0"),                                      │
│      "bboxY0": bbox.get("y0"),                                      │
│      "bboxX1": bbox.get("x1"),                                      │
│      "bboxY1": bbox.get("y1"),                                      │
│      "normX": result.get("normX"),                                  │
│      "normY": result.get("normY")                                   │
│    })                                                                │
└────────────────────────────┬─────────────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────────────┐
│          DATABASE: ENGINEERINGANALYSISCANDIDATE TABLE                │
│                     (ENHANCED SCHEMA)                                │
│                                                                      │
│  Record 1:                                                           │
│    originalDimensionText: "70.00 ±0.60"      ✅                    │
│    normalizedParameterName: "overall_length" ✅                    │
│    nominalValue: 70.0                        ✅                    │
│    toleranceSymmetric: 0.60                  ✅ NEW                │
│    toleranceUpper: 0.60                      ✅ NEW                │
│    toleranceLower: -0.60                     ✅ NEW                │
│    toleranceType: "BILATERAL"                ✅ NEW                │
│    dimensionType: "LINEAR"                   ✅ NEW                │
│    unit: "mm"                                ✅                    │
│    bboxX0: 100, bboxY0: 200                  ✅ NEW (from JSON)    │
│    bboxX1: 150, bboxY1: 210                  ✅ NEW                │
│    normX: 0.142, normY: 0.285                ✅ NEW                │
│    viewReference: "SECTION A-A"              ✅                    │
│    confidence: 0.92                          ✅                    │
│                                                                      │
│  Record 2:                                                           │
│    originalDimensionText: "Ø40.00 +3.0"      ✅                    │
│    nominalValue: 40.0                        ✅                    │
│    toleranceUpper: 3.0                       ✅ NEW                │
│    toleranceLower: 0.0                       ✅ NEW (explicit)     │
│    toleranceType: "UNILATERAL_PLUS"          ✅ NEW                │
│    prefix: "Ø"                               ✅ NEW                │
│    dimensionType: "DIAMETER"                 ✅ NEW                │
│    bboxX0: 200, bboxY0: 300                  ✅ NEW                │
│    normX: 0.285, normY: 0.428                ✅ NEW                │
│    viewReference: null                       ⚠️ But has coordinates!│
│                                                                      │
│  Record 3:                                                           │
│    originalDimensionText: "15°~30°"          ✅                    │
│    rangeMin: 15.0                            ✅ NEW                │
│    rangeMax: 30.0                            ✅ NEW                │
│    nominalValue: 22.5                        ✅ NEW (midpoint)     │
│    toleranceType: "RANGE"                    ✅ NEW                │
│    unit: "deg"                               ✅                    │
│    bboxX0: 300, bboxY0: 400                  ✅ NEW                │
│                                                                      │
│  Record 4:                                                           │
│    originalDimensionText: "20 X"             ✅                    │
│    nominalValue: 20                          ✅                    │
│    isIncomplete: true                        ✅ NEW FLAG!          │
│    normalizedParameterName: "unknown"        ✅                    │
│    confidence: 0.0                           ✅ (AI didn't classify)│
│    bboxX0: 400, bboxY0: 500                  ✅ NEW                │
└────────────────────────────┬─────────────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────────────┐
│                     FRONTEND DISPLAY                                 │
│                     (ENHANCED VERSION)                               │
│                                                                      │
│  Candidate 1:                                                        │
│    Parameter: Overall Length                                         │
│    Value: 70.00 ±0.60 mm    ✅ FORMATTED FROM STRUCTURED DATA!     │
│    Tolerance: Bilateral ±0.60 mm                                    │
│    Location: SECTION A-A (Page 1) at (100, 200)                    │
│    Original: "70.00 ±0.60"                                          │
│    [✓] Can compute limits: 69.40 to 70.60                          │
│                                                                      │
│  Candidate 2:                                                        │
│    Parameter: Diameter                                               │
│    Value: Ø40.00 +3.0 mm    ✅ FORMATTED WITH PREFIX!              │
│    Tolerance: Unilateral +3.0/-0.0 mm                               │
│    Location: Page 1 at (200, 300) ✅ SHOWS BBOX WHEN NO VIEW!     │
│    Original: "Ø40.00 +3.0"                                          │
│    [✓] Can compute limits: 40.00 to 43.00                          │
│                                                                      │
│  Candidate 3:                                                        │
│    Parameter: Angle                                                  │
│    Value: 15°~30° (Range)   ✅ FORMATTED AS RANGE!                 │
│    Range: 15° minimum, 30° maximum                                  │
│    Location: Page 1 at (300, 400)                                   │
│    Original: "15°~30°"                                              │
│    [✓] Can compute midpoint: 22.5°                                 │
│                                                                      │
│  Candidate 4:                                                        │
│    Parameter: Unknown                                                │
│    Value: 20 X              ⚠️ INCOMPLETE                          │
│    [⚠] Incomplete Dimension - Requires Review                      │
│    Location: Page 1 at (400, 500)                                   │
│    Original: "20 X"                                                 │
│    Note: May be quantity, partial text, or OCR error               │
│    Action Required: Engineer must review drawing context           │
└──────────────────────────────────────────────────────────────────────┘
```

## Key Improvements Summary

### ✅ Parser Enhancements
- Added MIN pattern support
- Added MAX pattern support
- Added Range (~) pattern support
- Added incomplete dimension detection
- Preserves all tolerance metadata

### ✅ Data Pipeline Fixes
- No data loss in `_make_candidates()`
- All parsed fields passed through
- Location data extracted from JSON
- Tolerance metadata preserved

### ✅ Database Schema Expansion
- 15+ new fields for tolerance representation
- 6 new fields for location coordinates
- Flags for incomplete/reference dimensions
- Duplicate tracking capability

### ✅ Frontend Improvements
- Smart location fallback (view → bbox → norm → page)
- Formatted tolerance display
- Incomplete dimension badges
- Duplicate indicators
- Computable tolerance limits

## Implementation Impact

### Before:
❌ 70% of tolerance information lost  
❌ "unknown" locations despite having coordinates  
❌ No duplicate detection  
❌ No incomplete dimension handling  

### After:
✅ 100% tolerance information preserved  
✅ Always shows best available location  
✅ Duplicate detection with manual review  
✅ Clear incomplete dimension indicators  

---

**Status:** Architecture documented, ready for implementation  
**Next Step:** Create Prisma migration and begin Phase 1
