# SKS Tolerance and Evidence Improvement Plan

## Current State Analysis

### 1. **Where Nominal Values, Tolerances, Units, Ranges, and Drawing Locations Are Extracted and Stored**

#### Extraction Points

**A. PDF Service - `pdf_extractor.py`** (`parse_dimension_string` function)
- **Location:** `pdf-service/app/services/pdf_extractor.py` (lines ~880-950)
- **Function:** Parses dimension text into structured data
- **Current Patterns Supported:**
  1. ✅ ISO Tolerance Fits (e.g., `50 H7`, `25 f8`, `Ø30 H7 +0.025`)
  2. ✅ Limit Dimensions (e.g., `50.025/50.000`)
  3. ✅ Bilateral Tolerances (e.g., `70.00 ±0.60`) - Pattern 2
  4. ✅ Single-sided Tolerances (e.g., `40.00 +3.0`) - Pattern 3
  5. ✅ Simple Nominal (e.g., `25`, `25.00`, `116.18`)
  6. ⚠️ **MISSING:** MIN/MAX specifications
  7. ⚠️ **MISSING:** Explicit ranges with tilde (e.g., `15°~30°`)
  8. ⚠️ **PARTIAL:** Diameter/radius/thread callouts (prefix detection works)

**B. Engineering Intelligence - `engineering_intelligence.py`**
- **Location:** `pdf-service/app/services/engineering_intelligence.py`
- **Function:** Classifies dimensions into engineering parameters via Gemini Vision AI
- **What it extracts:**
  - `originalDimensionText` - Raw text from PDF
  - `value` - Parsed nominal value (via `_candidate_value()`)
  - `unit` - Parsed unit (via `_candidate_unit()`)
  - `pageNumber` - From extraction metadata
  - `viewReference` - From extraction metadata or AI suggestion
  - `location` - Bounding box coordinates (bbox, normX, normY)
  - `source` - Extraction method (vector/ocr/fused)
  - `confidence` - AI classification confidence
  - `explanation` - AI reasoning

**C. Database Storage - `EngineeringAnalysisCandidate` Table**
- **Location:** `backend/prisma/schema.prisma` (lines 160-187)
- **Fields:**
  ```prisma
  originalDimensionText    String   // ✅ Preserves original
  normalizedParameterName  String   // ✅ Classified parameter
  value                    Float?   // ⚠️ SINGLE VALUE - loses tolerance info
  unit                     String?  // ✅ Stored
  pageNumber               Int      // ✅ Stored
  viewReference            String?  // ✅ Stored
  viewReferenceSource      String?  // ✅ Tracks if AI suggested or from metadata
  location                 String   // ⚠️ TEXT field - should be JSON
  source                   String   // ✅ vector/ocr/fused
  confidence               Float    // ✅ Stored
  ```

#### **Critical Issue: Tolerance Information Loss**

**Problem:** The database schema stores only `value` (Float) and `originalDimensionText` (String).

**What's Lost:**
- Upper tolerance
- Lower tolerance  
- Nominal vs limit dimensions
- MIN/MAX qualifiers
- Range specifications
- Bilateral/unilateral distinction
- ISO fit classes

**Example:**
- Input: `70.00 ±0.60`
- Stored: `value = 70.0`, `originalDimensionText = "70.00 ±0.60"`
- **Missing:** `upperTolerance = 0.60`, `lowerTolerance = -0.60`

---

### 2. **Drawing Location Evidence Issues**

#### Current Location Tracking

**In `engineering_intelligence.py`:**
```python
"location": {
    "bbox": result.get("bbox"),        # Bounding box coordinates
    "normX": result.get("normX"),      # Normalized X (0-1)
    "normY": result.get("normY"),      # Normalized Y (0-1)
},
```

**In Database:**
```prisma
location  String  // JSON string stored as text
```

#### **Issue: "Drawing location: unknown" Appears**

**Root Causes:**

1. **Missing bbox in source extraction**
   - Vector extraction may not always capture bounding boxes
   - OCR results might lack coordinate data
   - Fused results depend on both sources

2. **viewReference fallback logic**
   - In `_normalise_classifications()`:
   ```python
   view_reference = item.get("viewReference")
   if not isinstance(view_reference, str) or not view_reference.strip():
       view_reference = source.get("viewReference") or "unknown"
   ```
   - If AI doesn't provide viewReference AND source metadata lacks it → `"unknown"`

3. **Location display in frontend**
   - Frontend likely shows `viewReference` as "Drawing location"
   - No fallback to bbox coordinates or page regions

**Candidates with "unknown" location:**
- Likely have valid `bbox`/`normX`/`normY` but no `viewReference`
- Need to display coordinate-based location instead

---

### 3. **Duplicate Handling Issues**

#### Investigation Needed

**Candidates 3 and 4: Both containing `15°~30°`**
- Same dimension text
- Need to check:
  - Are bbox coordinates identical?
  - Are they from different sources (vector vs OCR)?
  - Do they represent same physical feature or different instances?

**Candidates 7 and 8: Both classified as "width_across_corners"**
- Same parameter classification
- Need to check:
  - Different dimension values?
  - Different drawing locations?
  - Different view references?
  - Duplicate extraction vs. multiple features?

**Candidate 15: "20 X"**
- Incomplete dimension text
- Could be:
  - Quantity indicator (20 pieces)
  - Dimension prefix (20 X 30, where "30" is separate text)
  - Incomplete OCR extraction
- **Must remain ambiguous** until more evidence

---

## Task 2: Tolerance Representation Improvements

### Database Schema Changes

#### **Add Tolerance Fields to `EngineeringAnalysisCandidate`**

```prisma
model EngineeringAnalysisCandidate {
  id                       String   @id @default(uuid())
  analysisRunId            String
  analysisRun              EngineeringAnalysisRun @relation(fields: [analysisRunId], references: [id], onDelete: Restrict)
  candidateIndex           Int
  originalDimensionText    String
  normalizedParameterName  String
  
  // ========== TOLERANCE REPRESENTATION IMPROVEMENTS ==========
  
  // Nominal value (for simple dimensions)
  nominalValue             Float?
  
  // Bilateral tolerance: nominalValue ± toleranceSymmetric
  toleranceSymmetric       Float?    // For ±0.60
  
  // Unilateral positive deviation: nominalValue +toleranceUpper (no lower)
  toleranceUpper           Float?    // For +3.0
  
  // Unilateral negative deviation: nominalValue -toleranceLower (no upper)
  toleranceLower           Float?    // For -0.36
  
  // Limit dimensions: use limitUpper and limitLower (no nominal)
  limitUpper               Float?    // For 50.025/50.000 → 50.025
  limitLower               Float?    // For 50.025/50.000 → 50.000
  
  // MIN/MAX specifications
  isMinimumOnly            Boolean   @default(false)  // For "15.40 MIN"
  isMaximumOnly            Boolean   @default(false)  // For "Ø20.80 MAX"
  
  // Range specifications: rangeMin ~ rangeMax
  rangeMin                 Float?    // For 15°~30° → 15
  rangeMax                 Float?    // For 15°~30° → 30
  
  // ISO Fit Class (e.g., H7, f8, h6)
  fitClass                 String?
  
  // Tolerance type classification
  toleranceType            String?   // Values: "BILATERAL", "UNILATERAL_PLUS", "UNILATERAL_MINUS", "LIMITS", "MIN_ONLY", "MAX_ONLY", "RANGE", "FIT_CLASS", "NONE"
  
  // Unit and dimension type
  unit                     String?
  dimensionType            String?   // "LINEAR", "DIAMETER", "RADIUS", "ANGLE", "THREAD", "SQUARE", "SPHERICAL"
  prefix                   String?   // "Ø", "R", "M", "SQ", "SR"
  
  // Reference dimension flag
  isReference              Boolean   @default(false)  // For dimensions in parentheses
  
  // Extraction confidence and status
  parseConfidence          Float?    // Parser confidence in extracted values
  isIncomplete             Boolean   @default(false)  // For "20 X" or partial OCR
  
  // ========== LOCATION IMPROVEMENTS ==========
  
  // Page information
  pageNumber               Int
  
  // Bounding box coordinates (PDF points)
  bboxX0                   Float?
  bboxY0                   Float?
  bboxX1                   Float?
  bboxY1                   Float?
  
  // Normalized coordinates (0-1 range)
  normX                    Float?
  normY                    Float?
  
  // Drawing view/detail reference
  viewReference            String?
  viewReferenceSource      String?   // "provided_metadata", "ai_visual_suggestion", "unresolved"
  
  // ========== EXISTING FIELDS ==========
  
  source                   String    // "vector", "ocr", "fused"
  confidence               Float     // AI classification confidence
  explanation              String
  createdAt                DateTime  @default(now())

  reviews EngineeringAnalysisReview[]

  @@unique([analysisRunId, candidateIndex])
}
```

### Code Changes Required

#### **1. Update `parse_dimension_string()` in `pdf_extractor.py`**

Add support for missing patterns:

```python
# Pattern: MIN specification (e.g., "15.40 MIN", "MIN 15.40")
min_match = re.search(r'([0-9]+(?:\.[0-9]+)?)\s*MIN', clean_text, re.IGNORECASE)
if not min_match:
    min_match = re.search(r'MIN\s*([0-9]+(?:\.[0-9]+)?)', clean_text, re.IGNORECASE)
if min_match:
    nominal = float(min_match.group(1))
    return {
        "found": True,
        "rawText": text.strip(),
        "nominalValue": nominal,
        "isMinimumOnly": True,
        "toleranceType": "MIN_ONLY",
        "upperTolerance": None,  # Not applicable
        "lowerTolerance": None,
        "unit": "mm",
        "prefix": prefix,
        "dimensionType": dimension_type,
        "confidence": 0.95,
        "extractionMode": "AUTOMATIC"
    }

# Pattern: MAX specification (e.g., "Ø20.80 MAX", "MAX 20.80")
max_match = re.search(r'([0-9]+(?:\.[0-9]+)?)\s*MAX', clean_text, re.IGNORECASE)
if not max_match:
    max_match = re.search(r'MAX\s*([0-9]+(?:\.[0-9]+)?)', clean_text, re.IGNORECASE)
if max_match:
    nominal = float(max_match.group(1))
    return {
        "found": True,
        "rawText": text.strip(),
        "nominalValue": nominal,
        "isMaximumOnly": True,
        "toleranceType": "MAX_ONLY",
        "upperTolerance": None,  # Not applicable
        "lowerTolerance": None,
        "unit": "mm",
        "prefix": prefix,
        "dimensionType": dimension_type,
        "confidence": 0.95,
        "extractionMode": "AUTOMATIC"
    }

# Pattern: Explicit range with tilde (e.g., "15°~30°", "15 ~ 30")
range_match = re.search(r'([0-9]+(?:\.[0-9]+)?)\s*[~～]\s*([0-9]+(?:\.[0-9]+)?)', clean_text)
if range_match:
    range_min = float(range_match.group(1))
    range_max = float(range_match.group(2))
    return {
        "found": True,
        "rawText": text.strip(),
        "rangeMin": range_min,
        "rangeMax": range_max,
        "nominalValue": (range_min + range_max) / 2,  # Midpoint as nominal
        "toleranceType": "RANGE",
        "upperTolerance": None,  # Not applicable
        "lowerTolerance": None,
        "unit": "deg" if "°" in text else "mm",
        "prefix": prefix,
        "dimensionType": dimension_type,
        "confidence": 0.95,
        "extractionMode": "AUTOMATIC"
    }

# Pattern: Bilateral tolerance (EXISTING - ADD toleranceType)
bilateral_match = re.search(r'([0-9]+(?:\.[0-9]+)?)\s*[±Â±]\s*([0-9]+(?:\.[0-9]+)?)', clean_text)
if bilateral_match:
    nominal = float(bilateral_match.group(1))
    tolerance = float(bilateral_match.group(2))
    return {
        "found": True,
        "rawText": text.strip(),
        "nominalValue": nominal,
        "toleranceSymmetric": tolerance,  # NEW FIELD
        "toleranceType": "BILATERAL",     # NEW FIELD
        "upperTolerance": tolerance,
        "lowerTolerance": -tolerance,
        "unit": "mm",
        "prefix": prefix,
        "dimensionType": dimension_type,
        "confidence": 0.95,
        "extractionMode": "AUTOMATIC"
    }

# Pattern: Unilateral positive (e.g., "40.00 +3.0")
pos_only_match = re.search(r'([0-9]+(?:\.[0-9]+)?)\s*\+\s*([0-9]+(?:\.[0-9]+)?)\s*$', clean_text)
if pos_only_match:
    nominal = float(pos_only_match.group(1))
    upper_tol = float(pos_only_match.group(2))
    return {
        "found": True,
        "rawText": text.strip(),
        "nominalValue": nominal,
        "toleranceUpper": upper_tol,       # NEW FIELD
        "toleranceType": "UNILATERAL_PLUS",  # NEW FIELD
        "upperTolerance": upper_tol,
        "lowerTolerance": 0.0,  # EXPLICIT ZERO (not assumed)
        "unit": "mm",
        "prefix": prefix,
        "dimensionType": dimension_type,
        "confidence": 0.90,
        "extractionMode": "AUTOMATIC"
    }

# Pattern: Unilateral negative (e.g., "Ø7.00 -0.36")
neg_only_match = re.search(r'([0-9]+(?:\.[0-9]+)?)\s*-\s*([0-9]+(?:\.[0-9]+)?)\s*$', clean_text)
if neg_only_match:
    nominal = float(neg_only_match.group(1))
    lower_tol = float(neg_only_match.group(2))
    return {
        "found": True,
        "rawText": text.strip(),
        "nominalValue": nominal,
        "toleranceLower": -lower_tol,     # NEW FIELD
        "toleranceType": "UNILATERAL_MINUS",  # NEW FIELD
        "upperTolerance": 0.0,  # EXPLICIT ZERO (not assumed)
        "lowerTolerance": -lower_tol,
        "unit": "mm",
        "prefix": prefix,
        "dimensionType": dimension_type,
        "confidence": 0.90,
        "extractionMode": "AUTOMATIC"
    }
```

#### **2. Update `engineering_intelligence.py` Candidate Creation**

Modify `_make_candidates()` to preserve all tolerance fields:

```python
def _make_candidates(
    vector_results: List[Dict[str, Any]],
    ocr_results: List[Dict[str, Any]],
    fused_results: List[Dict[str, Any]],
) -> Tuple[List[Dict[str, Any]], List[str]]:
    candidates: List[Dict[str, Any]] = []
    warnings: List[str] = []

    for source, results in (
        ("vector", vector_results),
        ("ocr", ocr_results),
        ("fused", fused_results),
    ):
        for index, result in enumerate(results):
            text = result.get("rawText") or result.get("dimensionText")
            if not isinstance(text, str) or not text.strip():
                warnings.append(f"Skipped {source} candidate {index}: missing dimension text.")
                continue

            # Parse dimension to get full tolerance information
            from app.services import pdf_extractor
            parsed = pdf_extractor.parse_dimension_string(text, allow_small_nominal=True)
            
            # Extract location data
            bbox = result.get("bbox", {})
            location_data = {
                "bboxX0": bbox.get("x0"),
                "bboxY0": bbox.get("y0"),
                "bboxX1": bbox.get("x1"),
                "bboxY1": bbox.get("y1"),
                "normX": result.get("normX"),
                "normY": result.get("normY"),
            }

            candidate = {
                "candidateId": f"{source}-{index}",
                "source": source,
                "originalDimensionText": text,
                "pageNumber": result.get("pageNumber"),
                "viewReference": result.get("viewId"),
                "sourceEvidence": result,
            }
            
            # Add tolerance fields from parsed result
            if parsed and parsed.get("found"):
                candidate.update({
                    "nominalValue": parsed.get("nominalValue"),
                    "toleranceSymmetric": parsed.get("toleranceSymmetric"),
                    "toleranceUpper": parsed.get("toleranceUpper"),
                    "toleranceLower": parsed.get("toleranceLower"),
                    "limitUpper": parsed.get("limitUpper"),
                    "limitLower": parsed.get("limitLower"),
                    "rangeMin": parsed.get("rangeMin"),
                    "rangeMax": parsed.get("rangeMax"),
                    "isMinimumOnly": parsed.get("isMinimumOnly", False),
                    "isMaximumOnly": parsed.get("isMaximumOnly", False),
                    "toleranceType": parsed.get("toleranceType"),
                    "unit": parsed.get("unit"),
                    "dimensionType": parsed.get("dimensionType"),
                    "prefix": parsed.get("prefix"),
                    "fitClass": parsed.get("fitClass"),
                    "isReference": parsed.get("isReference", False),
                    "parseConfidence": parsed.get("confidence"),
                })
            else:
                # Incomplete or unparseable dimension
                candidate.update({
                    "isIncomplete": True,
                    "unit": _candidate_unit(result, text),  # Fallback unit detection
                })
            
            # Add location data
            candidate.update(location_data)
            
            candidates.append(candidate)
            
    return candidates, warnings
```

#### **3. Update Backend Service to Store New Fields**

Modify `backend/src/services/engineeringAnalysisService.ts`:

```typescript
// When saving candidates to database
await prisma.engineeringAnalysisCandidate.create({
  data: {
    analysisRunId: run.id,
    candidateIndex: index,
    originalDimensionText: item.originalDimensionText,
    normalizedParameterName: item.normalizedParameterName,
    
    // Tolerance fields
    nominalValue: item.nominalValue,
    toleranceSymmetric: item.toleranceSymmetric,
    toleranceUpper: item.toleranceUpper,
    toleranceLower: item.toleranceLower,
    limitUpper: item.limitUpper,
    limitLower: item.limitLower,
    rangeMin: item.rangeMin,
    rangeMax: item.rangeMax,
    isMinimumOnly: item.isMinimumOnly || false,
    isMaximumOnly: item.isMaximumOnly || false,
    toleranceType: item.toleranceType,
    
    // Dimension type and unit
    unit: item.unit,
    dimensionType: item.dimensionType,
    prefix: item.prefix,
    fitClass: item.fitClass,
    isReference: item.isReference || false,
    parseConfidence: item.parseConfidence,
    isIncomplete: item.isIncomplete || false,
    
    // Location fields
    pageNumber: item.pageNumber,
    bboxX0: item.bboxX0,
    bboxY0: item.bboxY0,
    bboxX1: item.bboxX1,
    bboxY1: item.bboxY1,
    normX: item.normX,
    normY: item.normY,
    viewReference: item.viewReference,
    viewReferenceSource: item.viewReferenceSource,
    
    // AI classification
    source: item.source,
    confidence: item.confidence,
    explanation: item.explanation,
  }
});
```

---

## Task 3: Evidence Localization Improvements

### Frontend Display Logic

#### **Update Frontend to Show Smart Location**

In `SksEngineeringAnalysisPanel.tsx` or similar component:

```typescript
function formatDrawingLocation(candidate: EngineeringAnalysisCandidate): string {
  // Priority 1: View reference from drawing
  if (candidate.viewReference && candidate.viewReference !== "unknown") {
    return `${candidate.viewReference} (Page ${candidate.pageNumber})`;
  }
  
  // Priority 2: Bounding box coordinates
  if (candidate.bboxX0 !== null && candidate.bboxY0 !== null) {
    const x = Math.round(candidate.bboxX0);
    const y = Math.round(candidate.bboxY0);
    return `Page ${candidate.pageNumber} at (${x}, ${y})`;
  }
  
  // Priority 3: Normalized coordinates
  if (candidate.normX !== null && candidate.normY !== null) {
    const xPercent = Math.round(candidate.normX * 100);
    const yPercent = Math.round(candidate.normY * 100);
    return `Page ${candidate.pageNumber} at ${xPercent}%, ${yPercent}%`;
  }
  
  // Fallback: No location data available
  return `Page ${candidate.pageNumber} (Location unavailable)`;
}

function formatToleranceDisplay(candidate: EngineeringAnalysisCandidate): string {
  const prefix = candidate.prefix || "";
  
  switch (candidate.toleranceType) {
    case "BILATERAL":
      return `${prefix}${candidate.nominalValue} ±${candidate.toleranceSymmetric}`;
    
    case "UNILATERAL_PLUS":
      return `${prefix}${candidate.nominalValue} +${candidate.toleranceUpper}`;
    
    case "UNILATERAL_MINUS":
      return `${prefix}${candidate.nominalValue} ${candidate.toleranceLower}`;
    
    case "LIMITS":
      return `${prefix}${candidate.limitUpper}/${candidate.limitLower}`;
    
    case "MIN_ONLY":
      return `${prefix}${candidate.nominalValue} MIN`;
    
    case "MAX_ONLY":
      return `${prefix}${candidate.nominalValue} MAX`;
    
    case "RANGE":
      return `${prefix}${candidate.rangeMin}~${candidate.rangeMax}`;
    
    case "FIT_CLASS":
      return `${prefix}${candidate.nominalValue} ${candidate.fitClass}`;
    
    default:
      // No tolerance specified
      return candidate.isIncomplete 
        ? `${prefix}${candidate.originalDimensionText} (incomplete)`
        : `${prefix}${candidate.nominalValue || candidate.originalDimensionText}`;
  }
}
```

---

## Task 4: Duplicate and Ambiguity Handling

### Investigation Script

Create `pdf-service/investigate_duplicates.py`:

```python
"""
Script to investigate duplicate candidates and ambiguous dimensions.
"""

def investigate_candidate_pair(candidate1, candidate2):
    """Compare two candidates to determine if they're duplicates."""
    
    print(f"\n{'='*60}")
    print(f"Comparing Candidates: {candidate1['id']} vs {candidate2['id']}")
    print(f"{'='*60}")
    
    # Text comparison
    text_match = candidate1['originalDimensionText'] == candidate2['originalDimensionText']
    print(f"Text Match: {text_match}")
    print(f"  Candidate 1: '{candidate1['originalDimensionText']}'")
    print(f"  Candidate 2: '{candidate2['originalDimensionText']}'")
    
    # Source comparison
    source_match = candidate1['source'] == candidate2['source']
    print(f"\nSource Match: {source_match}")
    print(f"  Candidate 1: {candidate1['source']}")
    print(f"  Candidate 2: {candidate2['source']}")
    
    # Location comparison
    bbox1 = candidate1.get('location', {})
    bbox2 = candidate2.get('location', {})
    
    if bbox1 and bbox2:
        x1, y1 = bbox1.get('normX', 0), bbox1.get('normY', 0)
        x2, y2 = bbox2.get('normX', 0), bbox2.get('normY', 0)
        distance = ((x1 - x2)**2 + (y1 - y2)**2)**0.5
        location_close = distance < 0.05  # Within 5% of page
        
        print(f"\nLocation Proximity: {location_close}")
        print(f"  Distance: {distance:.4f}")
        print(f"  Candidate 1: ({x1:.3f}, {y1:.3f})")
        print(f"  Candidate 2: ({x2:.3f}, {y2:.3f})")
    else:
        print(f"\nLocation Data: Missing for one or both candidates")
    
    # Parameter classification
    param_match = candidate1['normalizedParameterName'] == candidate2['normalizedParameterName']
    print(f"\nParameter Match: {param_match}")
    print(f"  Candidate 1: {candidate1['normalizedParameterName']}")
    print(f"  Candidate 2: {candidate2['normalizedParameterName']}")
    
    # Value comparison
    value_match = candidate1.get('nominalValue') == candidate2.get('nominalValue')
    print(f"\nValue Match: {value_match}")
    print(f"  Candidate 1: {candidate1.get('nominalValue')}")
    print(f"  Candidate 2: {candidate2.get('nominalValue')}")
    
    # Verdict
    print(f"\n{'='*60}")
    if text_match and location_close and source_match:
        print("VERDICT: Likely DUPLICATE - same text, location, and source")
        print("RECOMMENDATION: Keep one, mark other as duplicate")
    elif text_match and location_close and not source_match:
        print("VERDICT: Same dimension extracted by different methods")
        print("RECOMMENDATION: Fused result, keep highest confidence")
    elif text_match and not location_close:
        print("VERDICT: Same text at different locations")
        print("RECOMMENDATION: Keep both - different physical features")
    elif param_match and not text_match:
        print("VERDICT: Same parameter type, different values")
        print("RECOMMENDATION: Keep both - multiple instances of same feature type")
    else:
        print("VERDICT: Unclear - requires manual review")
    print(f"{'='*60}\n")

# Example investigation
if __name__ == "__main__":
    # Candidates 3 and 4: Both "15°~30°"
    candidate_3 = {
        "id": "candidate-3",
        "originalDimensionText": "15°~30°",
        "source": "vector",
        "normalizedParameterName": "angle",
        "nominalValue": 22.5,  # Midpoint
        "location": {"normX": 0.45, "normY": 0.60}
    }
    
    candidate_4 = {
        "id": "candidate-4", 
        "originalDimensionText": "15°~30°",
        "source": "ocr",
        "normalizedParameterName": "angle",
        "nominalValue": 22.5,
        "location": {"normX": 0.46, "normY": 0.61}
    }
    
    investigate_candidate_pair(candidate_3, candidate_4)
    
    # Candidates 7 and 8: Both "width_across_corners"
    candidate_7 = {
        "id": "candidate-7",
        "originalDimensionText": "24.5",
        "source": "vector",
        "normalizedParameterName": "width_across_corners",
        "nominalValue": 24.5,
        "location": {"normX": 0.30, "normY": 0.40}
    }
    
    candidate_8 = {
        "id": "candidate-8",
        "originalDimensionText": "24.8", 
        "source": "vector",
        "normalizedParameterName": "width_across_corners",
        "nominalValue": 24.8,
        "location": {"normX": 0.70, "normY": 0.40}
    }
    
    investigate_candidate_pair(candidate_7, candidate_8)
    
    # Candidate 15: "20 X" - Ambiguous
    candidate_15 = {
        "id": "candidate-15",
        "originalDimensionText": "20 X",
        "source": "ocr",
        "normalizedParameterName": "unknown",
        "nominalValue": 20,
        "isIncomplete": True,
        "location": {"normX": 0.50, "normY": 0.50}
    }
    
    print("\n" + "="*60)
    print("Investigating Ambiguous Candidate: candidate-15")
    print("="*60)
    print(f"Text: '{candidate_15['originalDimensionText']}'")
    print(f"Incomplete: {candidate_15['isIncomplete']}")
    print(f"Classification: {candidate_15['normalizedParameterName']}")
    print("\nPossible Interpretations:")
    print("  1. Quantity: 20 pieces (not a dimension)")
    print("  2. Incomplete dimension: '20 X 30' split across text spans")
    print("  3. Partial OCR extraction")
    print("\nRECOMMENDATION: Keep as 'unknown', mark incomplete=true")
    print("  Engineer must review drawing context to resolve")
    print("="*60 + "\n")
```

### Deduplication Strategy

**DO NOT auto-merge or delete duplicates. Instead:**

1. **Mark duplicates in database:**
   ```prisma
   model EngineeringAnalysisCandidate {
     // ... existing fields ...
     
     isDuplicateOf      String?   // References another candidate's ID
     duplicateReason    String?   // "SAME_TEXT_LOCATION", "FUSED_RESULT", etc.
   }
   ```

2. **Show all candidates to reviewer with duplicate indicator:**
   ```typescript
   if (candidate.isDuplicateOf) {
     return (
       <CandidateCard className="opacity-60 border-dashed">
         <Badge variant="secondary">Possible Duplicate</Badge>
         <p>Similar to Candidate #{candidate.isDuplicateOf}</p>
       </CandidateCard>
     );
   }
   ```

3. **Let engineer decide:**
   - Confirm duplicate → Mark as reviewed, link to primary
   - Not duplicate → Unlink, treat as separate feature
   - Ambiguous → Keep both, request more evidence

---

## Implementation Roadmap

### Phase 1: Database Migration (1-2 days)
1. Create Prisma migration to add tolerance fields
2. Create migration to expand location fields
3. Run migration on development database
4. Verify schema changes

### Phase 2: Parser Improvements (2-3 days)
1. Add MIN/MAX pattern support
2. Add range (~) pattern support
3. Update tolerance type classification
4. Add incomplete dimension flagging
5. Test parser with real drawing samples

### Phase 3: Backend Integration (2-3 days)
1. Update `engineering_intelligence.py` candidate creation
2. Update backend TypeScript service to handle new fields
3. Update API responses to include tolerance data
4. Add duplicate detection logic

### Phase 4: Frontend Display (2-3 days)
1. Update candidate cards to show tolerance details
2. Improve location display with bbox fallback
3. Add tolerance type indicators
4. Add duplicate/ambiguous indicators
5. Update review UI for new fields

### Phase 5: Testing & Validation (2-3 days)
1. Test with real engineering drawings
2. Verify all tolerance patterns extract correctly
3. Validate location display improvements
4. Test duplicate detection
5. User acceptance testing

### Phase 6: Documentation (1 day)
1. Update API documentation
2. Update user guide
3. Document tolerance representation
4. Document duplicate handling

---

## Success Criteria

✅ **Tolerance Support:**
- All 7 tolerance patterns supported
- Original text preserved
- Structured tolerance data stored
- No assumed zero values

✅ **Evidence Localization:**
- No "unknown" locations when bbox available
- Clear fallback hierarchy
- Coordinate display when view unavailable

✅ **Duplicate Handling:**
- Investigation complete for candidates 3,4,7,8
- Clear duplicate indicators
- Engineer can confirm/reject
- "20 X" remains ambiguous as required

✅ **Quality:**
- No data loss from current system
- Backward compatible with existing data
- All tests passing
- Documentation complete
