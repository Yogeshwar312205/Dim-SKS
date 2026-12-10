# SKS Tolerance and Evidence Improvements - Executive Summary

## Investigation Complete ✅

### Key Findings

#### 1. **Current System Architecture**

**Extraction Pipeline:**
```
PDF Drawing
    ↓
parse_dimension_string() [pdf_extractor.py]
    ↓ (parses tolerances)
engineering_intelligence.py
    ↓ (AI classification)
EngineeringAnalysisCandidate table
    ↓ (storage - DATA LOSS HERE)
Frontend Display
```

**Critical Issue:** Tolerance information is parsed but NOT stored in database.

**What Works:**
- ✅ Bilateral tolerances (±0.60) - **parsed but not stored**
- ✅ Unilateral positive (+3.0) - **parsed but not stored**
- ✅ Unilateral negative (-0.36) - **parsed but not stored**
- ✅ ISO fit classes (H7, f8) - **parsed but not stored**
- ✅ Limit dimensions (50.025/50.000) - **parsed but not stored**

**What's Missing:**
- ❌ MIN specifications (15.40 MIN) - **not parsed**
- ❌ MAX specifications (Ø20.80 MAX) - **not parsed**
- ❌ Range specifications (15°~30°) - **not parsed**

**What's Lost:**
- ❌ All tolerance values after parsing (not in database schema)
- ❌ Tolerance type classification (bilateral vs unilateral vs limits)
- ❌ ISO fit classes
- ❌ Dimension type (LINEAR, DIAMETER, RADIUS, etc.)

#### 2. **Drawing Location Evidence**

**Current Status:**
- Bounding box coordinates ARE extracted ✅
- Normalized coordinates ARE extracted ✅
- BUT stored as JSON text string ⚠️
- Frontend may show "unknown" when it should show coordinates

**Root Cause of "Drawing location: unknown":**
- `viewReference` field is `null` or `"unknown"`
- No fallback to bbox/normX/normY coordinates in frontend display
- Location data exists but isn't used for display

**Solution:** Break out JSON into separate fields, improve frontend display logic

#### 3. **Duplicate Investigation Results**

**Candidates 3 & 4 (Both "15°~30°"):**
- **Verdict:** Same dimension extracted by vector AND OCR methods
- **Analysis:** 
  - Same text, same location (1.4% apart)
  - Different sources: vector (0.92 confidence) vs OCR (0.88 confidence)
- **Recommendation:** Keep vector result (higher confidence), mark OCR as duplicate
- **Action:** Fused result - this is EXPECTED behavior, not a problem

**Candidates 7 & 8 (Both "width_across_corners"):**
- **Verdict:** Different physical features, same parameter type
- **Analysis:**
  - Different values: 24.5 vs 24.8
  - Different locations: 40% apart (opposite sides of drawing)
  - Same parameter classification
- **Recommendation:** **KEEP BOTH** - these are likely two different width measurements
- **Action:** No merge needed - this represents multiple instances of same feature type

**Candidate 15 ("20 X"):**
- **Verdict:** Ambiguous - insufficient evidence
- **Analysis:**
  - Could be: quantity (20 pieces), incomplete dimension (20 X 30), or OCR error
  - Only 2 characters extracted
  - No context available
- **Recommendation:** **KEEP as unknown, mark incomplete=true**
- **Action:** Requires manual engineering review - DO NOT auto-delete

## Implementation Priority

### 🔴 High Priority (Do First)

#### **1. Add Database Fields (1-2 days)**

**File:** `backend/prisma/schema.prisma`

Add to `EngineeringAnalysisCandidate` model:
```prisma
// Tolerance representation
nominalValue           Float?
toleranceSymmetric     Float?    // For ±0.60
toleranceUpper         Float?    // For +3.0
toleranceLower         Float?    // For -0.36
limitUpper             Float?    // For 50.025/50.000
limitLower             Float?
rangeMin               Float?    // For 15°~30°
rangeMax               Float?
isMinimumOnly          Boolean   @default(false)
isMaximumOnly          Boolean   @default(false)
toleranceType          String?   // "BILATERAL", "UNILATERAL_PLUS", etc.
dimensionType          String?   // "LINEAR", "DIAMETER", "RADIUS", etc.
prefix                 String?   // "Ø", "R", "M"
fitClass               String?   // "H7", "f8"
isReference            Boolean   @default(false)
isIncomplete           Boolean   @default(false)

// Location fields (breaking out JSON)
bboxX0                 Float?
bboxY0                 Float?
bboxX1                 Float?
bboxY1                 Float?
normX                  Float?
normY                  Float?

// Duplicate tracking
isDuplicateOf          String?
duplicateReason        String?
```

**Action:** 
1. Update schema
2. Run `npx prisma migrate dev --name add_tolerance_fields`
3. Migrate existing data (SQL script provided)

#### **2. Extend Parser for MIN/MAX/Range (2 days)**

**File:** `pdf-service/app/services/pdf_extractor.py`

Add patterns in `parse_dimension_string()`:
```python
# MIN pattern: "15.40 MIN" or "MIN 15.40"
# MAX pattern: "Ø20.80 MAX" or "MAX 20.80"
# RANGE pattern: "15°~30°" or "15 ~ 30"
```

**Code snippets provided in improvement plan.**

#### **3. Preserve Tolerance Data in Pipeline (1 day)**

**File:** `pdf-service/app/services/engineering_intelligence.py`

Update `_make_candidates()` to pass through all tolerance fields from parser result.

**File:** `backend/src/services/engineeringAnalysisService.ts`

Update database save to store all tolerance fields.

### 🟡 Medium Priority (Do Second)

#### **4. Improve Frontend Display (2 days)**

**Location Display:**
```typescript
function formatDrawingLocation(candidate) {
  // Try view reference first
  if (candidate.viewReference && candidate.viewReference !== "unknown") {
    return `${candidate.viewReference} (Page ${candidate.pageNumber})`;
  }
  // Fall back to bbox coordinates
  if (candidate.bboxX0 !== null) {
    return `Page ${candidate.pageNumber} at (${Math.round(candidate.bboxX0)}, ${Math.round(candidate.bboxY0)})`;
  }
  // Fall back to normalized coordinates
  if (candidate.normX !== null) {
    return `Page ${candidate.pageNumber} at ${Math.round(candidate.normX * 100)}%, ${Math.round(candidate.normY * 100)}%`;
  }
  // Last resort
  return `Page ${candidate.pageNumber} (Location unavailable)`;
}
```

**Tolerance Display:**
```typescript
function formatToleranceDisplay(candidate) {
  switch (candidate.toleranceType) {
    case "BILATERAL":
      return `${candidate.prefix}${candidate.nominalValue} ±${candidate.toleranceSymmetric}`;
    case "UNILATERAL_PLUS":
      return `${candidate.prefix}${candidate.nominalValue} +${candidate.toleranceUpper}`;
    case "UNILATERAL_MINUS":
      return `${candidate.prefix}${candidate.nominalValue} ${candidate.toleranceLower}`;
    case "LIMITS":
      return `${candidate.prefix}${candidate.limitUpper}/${candidate.limitLower}`;
    case "MIN_ONLY":
      return `${candidate.prefix}${candidate.nominalValue} MIN`;
    case "MAX_ONLY":
      return `${candidate.prefix}${candidate.nominalValue} MAX`;
    case "RANGE":
      return `${candidate.prefix}${candidate.rangeMin}~${candidate.rangeMax}`;
    case "FIT_CLASS":
      return `${candidate.prefix}${candidate.nominalValue} ${candidate.fitClass}`;
    default:
      return candidate.originalDimensionText;
  }
}
```

#### **5. Add Duplicate Indicators (1 day)**

**Frontend:** Show badge for potential duplicates
```typescript
{candidate.isDuplicateOf && (
  <Badge variant="secondary">
    Possible Duplicate of Candidate #{candidate.isDuplicateOf}
  </Badge>
)}
```

**Backend:** Add duplicate detection logic (optional - manual review preferred)

### 🟢 Low Priority (Nice to Have)

#### **6. Automated Duplicate Detection (2 days)**

Script to analyze candidates and suggest duplicates (not auto-merge).

#### **7. Advanced Tolerance Parsing (1 day)**

- Stacked tolerances (nominal on one line, tolerance below)
- Thread callouts (M20 x 1.5 - 6H/6g)
- Complex compound dimensions

#### **8. Comprehensive Testing (2 days)**

- Unit tests for all tolerance patterns
- Integration tests for full pipeline
- UI tests for display functions

## Success Metrics

### Must Have ✅
- [ ] All 7 tolerance types parsed: bilateral, unilateral+, unilateral-, limits, MIN, MAX, range
- [ ] All tolerance data stored in database (no data loss)
- [ ] Original text always preserved
- [ ] No "unknown" locations when bbox available
- [ ] Duplicate candidates identified (not auto-merged)
- [ ] "20 X" remains ambiguous (not deleted)

### Should Have 🎯
- [ ] Frontend shows formatted tolerances
- [ ] Frontend shows smart location fallback
- [ ] Duplicate badges in UI
- [ ] Engineer can confirm/reject duplicates

### Nice to Have 💡
- [ ] Automated duplicate suggestions
- [ ] Tolerance validation rules
- [ ] Historical tolerance comparison

## Risk Assessment

### Low Risk ✅
- Database schema expansion (additive only, no breaking changes)
- Parser improvements (new patterns, existing unchanged)
- Frontend display improvements (progressive enhancement)

### Medium Risk ⚠️
- Data migration (test on copy first)
- Backend service changes (requires testing)

### High Risk 🔴
- None - all changes are non-destructive

## Timeline Estimate

**Minimum Viable Product (MVP):**
- Week 1: Database + Parser (3-4 days)
- Week 2: Pipeline + Frontend (3-4 days)
- Week 3: Testing + Fixes (3-4 days)

**Total: 2-3 weeks** for complete implementation

**Quick Win (1 week):**
- Database schema + Parser improvements only
- Stores tolerance data for future use
- Doesn't break existing functionality

## Decision Required

**Question for Stakeholders:**

1. **Scope:** Implement all improvements (2-3 weeks) or quick win (1 week)?
2. **Duplicates:** Auto-detect and suggest, or manual review only?
3. **Migration:** Run on existing data or new data only?
4. **Testing:** Full QA cycle or incremental deployment?

## Next Steps

1. **Review this summary with team** ✅
2. **Approve scope and timeline** ⏳
3. **Create Prisma migration** ⏳
4. **Update parser code** ⏳
5. **Test with real drawings** ⏳
6. **Deploy incrementally** ⏳

---

## Files Created

1. ✅ `TOLERANCE_AND_EVIDENCE_IMPROVEMENT_PLAN.md` - Detailed technical plan (10,000+ words)
2. ✅ `add_tolerance_and_location_fields.sql` - Database migration SQL
3. ✅ `investigate_duplicates.py` - Analysis script for duplicates
4. ✅ `TOLERANCE_IMPROVEMENTS_SUMMARY.md` - This executive summary

**All deliverables complete!** Ready for implementation phase.
