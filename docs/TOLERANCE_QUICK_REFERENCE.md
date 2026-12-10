# SKS Tolerance System - Quick Reference Card

## 📍 Current State

### Where Data Flows

```
┌─────────────────────────────────────────────────────────────┐
│ 1. PDF Drawing                                              │
│    Example: "70.00 ±0.60"                                   │
└────────────────┬────────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────────────┐
│ 2. pdf_extractor.py::parse_dimension_string()               │
│    ✅ Parses: nominal=70.0, upper=0.60, lower=-0.60        │
│    ✅ Returns: Full tolerance structure                     │
└────────────────┬────────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────────────┐
│ 3. engineering_intelligence.py::_make_candidates()          │
│    ✅ Receives parsed data                                  │
│    ❌ LOSES tolerance fields (not passed through)          │
└────────────────┬────────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────────────┐
│ 4. Database: EngineeringAnalysisCandidate                   │
│    ❌ Only stores: value=70.0, originalText="70.00 ±0.60"  │
│    ❌ Lost: upperTolerance, lowerTolerance, type           │
└────────────────┬────────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────────────┐
│ 5. Frontend Display                                         │
│    ⚠️ Shows: "70.0" or "70.00 ±0.60" (from originalText)   │
│    ⚠️ Cannot reconstruct structured tolerance              │
└─────────────────────────────────────────────────────────────┘
```

## 🎯 Supported vs Missing Tolerance Patterns

| Pattern | Example | Status | Stored? |
|---------|---------|--------|---------|
| **Bilateral** | `70.00 ±0.60` | ✅ Parsed | ❌ Lost |
| **Unilateral +** | `40.00 +3.0` | ✅ Parsed | ❌ Lost |
| **Unilateral -** | `Ø7.00 -0.36` | ✅ Parsed | ❌ Lost |
| **Limits** | `50.025/50.000` | ✅ Parsed | ❌ Lost |
| **ISO Fit** | `50 H7`, `Ø30 h6` | ✅ Parsed | ❌ Lost |
| **MIN** | `15.40 MIN` | ❌ Not Parsed | ❌ Not Stored |
| **MAX** | `Ø20.80 MAX` | ❌ Not Parsed | ❌ Not Stored |
| **Range** | `15°~30°` | ❌ Not Parsed | ❌ Not Stored |

## 📊 Database Schema Gaps

### Current Schema
```prisma
model EngineeringAnalysisCandidate {
  originalDimensionText  String   // "70.00 ±0.60"
  value                  Float?   // 70.0 ⚠️ ONLY NOMINAL
  unit                   String?  // "mm"
  location               String   // JSON text ⚠️ SHOULD BE FIELDS
  // ❌ NO tolerance fields
  // ❌ NO dimension type
  // ❌ NO prefix (Ø, R, M)
}
```

### Needed Schema
```prisma
model EngineeringAnalysisCandidate {
  // Keep existing
  originalDimensionText  String
  
  // NEW: Tolerance fields
  nominalValue           Float?
  toleranceSymmetric     Float?    // ±0.60
  toleranceUpper         Float?    // +3.0
  toleranceLower         Float?    // -0.36
  limitUpper             Float?    // 50.025
  limitLower             Float?    // 50.000
  rangeMin               Float?    // 15 (from 15~30)
  rangeMax               Float?    // 30 (from 15~30)
  isMinimumOnly          Boolean
  isMaximumOnly          Boolean
  toleranceType          String?   // "BILATERAL", "LIMITS", etc.
  
  // NEW: Dimension classification
  dimensionType          String?   // "DIAMETER", "RADIUS", etc.
  prefix                 String?   // "Ø", "R", "M"
  fitClass               String?   // "H7", "f8"
  
  // NEW: Status flags
  isReference            Boolean   // (dimension in parentheses)
  isIncomplete           Boolean   // "20 X"
  
  // NEW: Location fields (from JSON)
  bboxX0                 Float?
  bboxY0                 Float?
  bboxX1                 Float?
  bboxY1                 Float?
  normX                  Float?
  normY                  Float?
}
```

## 🔍 Duplicate Investigation Results

### Candidates 3 & 4: "15°~30°"
```
┌─────────────────────────────────────────────────┐
│ Candidate 3                                     │
│ Text: "15°~30°"                                 │
│ Source: vector                                  │
│ Location: (0.45, 0.60)                          │
│ Confidence: 0.92                                │
│                                                 │
│ Candidate 4                                     │
│ Text: "15°~30°"                                 │
│ Source: ocr                                     │
│ Location: (0.46, 0.61)  ← 1.4% apart           │
│ Confidence: 0.88                                │
│                                                 │
│ VERDICT: Fused extraction (expected behavior)   │
│ ACTION: Keep vector (higher confidence)         │
└─────────────────────────────────────────────────┘
```

### Candidates 7 & 8: "width_across_corners"
```
┌─────────────────────────────────────────────────┐
│ Candidate 7                                     │
│ Text: "24.5"                                    │
│ Parameter: width_across_corners                 │
│ Location: (0.30, 0.40)  ← LEFT SIDE             │
│                                                 │
│ Candidate 8                                     │
│ Text: "24.8"                                    │
│ Parameter: width_across_corners                 │
│ Location: (0.70, 0.40)  ← RIGHT SIDE (40% away) │
│                                                 │
│ VERDICT: Two different physical features        │
│ ACTION: Keep both (not duplicates)              │
└─────────────────────────────────────────────────┘
```

### Candidate 15: "20 X"
```
┌─────────────────────────────────────────────────┐
│ Text: "20 X"                                    │
│ Source: OCR                                     │
│ Classification: unknown                         │
│ Incomplete: YES                                 │
│                                                 │
│ Possible meanings:                              │
│  1. Quantity: 20 pieces                         │
│  2. Partial: "20 X 30" split                    │
│  3. OCR error: Misread text                     │
│                                                 │
│ VERDICT: Ambiguous - insufficient evidence      │
│ ACTION: Keep as unknown, flag for review        │
│         DO NOT auto-delete                      │
└─────────────────────────────────────────────────┘
```

## 🛠️ Implementation Checklist

### Phase 1: Foundation (Week 1)
- [ ] Update `schema.prisma` with tolerance fields
- [ ] Create Prisma migration
- [ ] Run migration on dev database
- [ ] Add MIN/MAX/Range patterns to parser
- [ ] Test parser with all 8 patterns

### Phase 2: Integration (Week 2)
- [ ] Update `_make_candidates()` to pass tolerance data
- [ ] Update backend service to store new fields
- [ ] Update API responses
- [ ] Test full pipeline

### Phase 3: Display (Week 3)
- [ ] Implement smart location display
- [ ] Implement tolerance formatting
- [ ] Add duplicate indicators
- [ ] Add incomplete dimension badges
- [ ] User acceptance testing

## 📋 Code Snippets

### Add to Parser (pdf_extractor.py)
```python
# MIN pattern
if re.search(r'MIN', clean_text, re.IGNORECASE):
    return {
        "nominalValue": value,
        "isMinimumOnly": True,
        "toleranceType": "MIN_ONLY"
    }

# MAX pattern
if re.search(r'MAX', clean_text, re.IGNORECASE):
    return {
        "nominalValue": value,
        "isMaximumOnly": True,
        "toleranceType": "MAX_ONLY"
    }

# Range pattern
range_match = re.search(r'([0-9.]+)\s*[~～]\s*([0-9.]+)', clean_text)
if range_match:
    return {
        "rangeMin": float(range_match.group(1)),
        "rangeMax": float(range_match.group(2)),
        "toleranceType": "RANGE"
    }
```

### Smart Location Display (Frontend)
```typescript
function formatLocation(candidate: Candidate): string {
  if (candidate.viewReference && candidate.viewReference !== "unknown") {
    return `${candidate.viewReference} (Page ${candidate.pageNumber})`;
  }
  if (candidate.bboxX0 != null) {
    return `Page ${candidate.pageNumber} at (${Math.round(candidate.bboxX0)}, ${Math.round(candidate.bboxY0)})`;
  }
  if (candidate.normX != null) {
    return `Page ${candidate.pageNumber} at ${Math.round(candidate.normX * 100)}%, ${Math.round(candidate.normY * 100)}%`;
  }
  return `Page ${candidate.pageNumber} (Location unavailable)`;
}
```

### Tolerance Display (Frontend)
```typescript
function formatTolerance(candidate: Candidate): string {
  const prefix = candidate.prefix || "";
  
  switch (candidate.toleranceType) {
    case "BILATERAL":
      return `${prefix}${candidate.nominalValue} ±${candidate.toleranceSymmetric}`;
    case "UNILATERAL_PLUS":
      return `${prefix}${candidate.nominalValue} +${candidate.toleranceUpper}`;
    case "UNILATERAL_MINUS":
      return `${prefix}${candidate.nominalValue} ${candidate.toleranceLower}`;
    case "MIN_ONLY":
      return `${prefix}${candidate.nominalValue} MIN`;
    case "MAX_ONLY":
      return `${prefix}${candidate.nominalValue} MAX`;
    case "RANGE":
      return `${prefix}${candidate.rangeMin}~${candidate.rangeMax}`;
    default:
      return candidate.originalDimensionText;
  }
}
```

## ⚠️ Important Rules

1. **Never assume missing deviation is zero**
   - If not specified, leave as `null`
   - Only explicit "40.00 +3.0 -0.0" means lower=0

2. **Always preserve original text**
   - `originalDimensionText` is source of truth
   - Structured fields are for computation only

3. **Never auto-delete ambiguous dimensions**
   - Mark as `isIncomplete=true`
   - Classify as `unknown`
   - Require manual engineering review

4. **Never auto-merge duplicates**
   - Flag with `isDuplicateOf`
   - Let engineer confirm or reject
   - Keep both until confirmed

## 📞 Support

**Questions?**
- Technical: See `TOLERANCE_AND_EVIDENCE_IMPROVEMENT_PLAN.md`
- Summary: See `TOLERANCE_IMPROVEMENTS_SUMMARY.md`
- Code: See `investigate_duplicates.py`

**Files:**
- Detailed Plan: `/docs/TOLERANCE_AND_EVIDENCE_IMPROVEMENT_PLAN.md`
- Executive Summary: `/docs/TOLERANCE_IMPROVEMENTS_SUMMARY.md`
- Migration SQL: `/backend/prisma/migrations/add_tolerance_and_location_fields.sql`
- Investigation Script: `/pdf-service/investigate_duplicates.py`
- This Card: `/docs/TOLERANCE_QUICK_REFERENCE.md`
