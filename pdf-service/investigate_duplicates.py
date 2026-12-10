"""
Investigation Script: Duplicate and Ambiguous Candidates

Analyzes specific candidates mentioned in requirements:
- Candidates 3 and 4: Both containing "15°~30°"
- Candidates 7 and 8: Both classified as "width_across_corners"
- Candidate 15: "20 X" (ambiguous)

Usage:
    python investigate_duplicates.py <analysisRunId>
    
Or provide candidate data directly in this script for offline analysis.
"""

import json
import math
from typing import Dict, Any, List, Optional


def calculate_distance(loc1: Dict, loc2: Dict) -> float:
    """Calculate Euclidean distance between two locations using normalized coordinates."""
    x1 = loc1.get('normX', loc1.get('bboxX0', 0))
    y1 = loc1.get('normY', loc1.get('bboxY0', 0))
    x2 = loc2.get('normX', loc2.get('bboxX0', 0))
    y2 = loc2.get('normY', loc2.get('bboxY0', 0))
    
    return math.sqrt((x1 - x2)**2 + (y1 - y2)**2)


def investigate_candidate_pair(
    candidate1: Dict[str, Any], 
    candidate2: Dict[str, Any],
    pair_name: str = "Candidate Pair"
) -> Dict[str, Any]:
    """
    Compare two candidates to determine if they're duplicates.
    Returns investigation results as a dictionary.
    """
    
    print(f"\n{'='*70}")
    print(f"INVESTIGATING: {pair_name}")
    print(f"{'='*70}")
    
    results = {
        "pair_name": pair_name,
        "verdict": "UNKNOWN",
        "recommendation": "MANUAL_REVIEW",
        "details": {}
    }
    
    # 1. Text comparison
    text1 = candidate1.get('originalDimensionText', '')
    text2 = candidate2.get('originalDimensionText', '')
    text_match = text1 == text2
    
    print(f"\n📝 TEXT COMPARISON:")
    print(f"  Match: {text_match}")
    print(f"  Candidate 1: '{text1}'")
    print(f"  Candidate 2: '{text2}'")
    
    results["details"]["text_match"] = text_match
    results["details"]["text1"] = text1
    results["details"]["text2"] = text2
    
    # 2. Source comparison
    source1 = candidate1.get('source', 'unknown')
    source2 = candidate2.get('source', 'unknown')
    source_match = source1 == source2
    
    print(f"\n🔍 SOURCE COMPARISON:")
    print(f"  Match: {source_match}")
    print(f"  Candidate 1: {source1}")
    print(f"  Candidate 2: {source2}")
    
    results["details"]["source_match"] = source_match
    results["details"]["source1"] = source1
    results["details"]["source2"] = source2
    
    # 3. Location comparison
    loc1 = candidate1.get('location', {})
    loc2 = candidate2.get('location', {})
    
    if loc1 and loc2:
        distance = calculate_distance(loc1, loc2)
        location_close = distance < 0.05  # Within 5% of page (threshold)
        
        print(f"\n📍 LOCATION COMPARISON:")
        print(f"  Proximity: {'CLOSE' if location_close else 'DISTANT'}")
        print(f"  Distance: {distance:.4f} (normalized units)")
        print(f"  Candidate 1: normX={loc1.get('normX', '?'):.3f}, normY={loc1.get('normY', '?'):.3f}")
        print(f"  Candidate 2: normX={loc2.get('normX', '?'):.3f}, normY={loc2.get('normY', '?'):.3f}")
        
        results["details"]["location_close"] = location_close
        results["details"]["distance"] = distance
    else:
        print(f"\n📍 LOCATION DATA: Missing or incomplete")
        results["details"]["location_close"] = None
    
    # 4. Parameter classification
    param1 = candidate1.get('normalizedParameterName', 'unknown')
    param2 = candidate2.get('normalizedParameterName', 'unknown')
    param_match = param1 == param2
    
    print(f"\n🏷️  PARAMETER CLASSIFICATION:")
    print(f"  Match: {param_match}")
    print(f"  Candidate 1: {param1}")
    print(f"  Candidate 2: {param2}")
    
    results["details"]["param_match"] = param_match
    results["details"]["param1"] = param1
    results["details"]["param2"] = param2
    
    # 5. Value comparison
    value1 = candidate1.get('nominalValue') or candidate1.get('value')
    value2 = candidate2.get('nominalValue') or candidate2.get('value')
    value_match = value1 == value2 if (value1 is not None and value2 is not None) else None
    
    print(f"\n🔢 VALUE COMPARISON:")
    print(f"  Match: {value_match}")
    print(f"  Candidate 1: {value1}")
    print(f"  Candidate 2: {value2}")
    
    results["details"]["value_match"] = value_match
    results["details"]["value1"] = value1
    results["details"]["value2"] = value2
    
    # 6. Tolerance comparison
    tol1 = candidate1.get('toleranceType', 'NONE')
    tol2 = candidate2.get('toleranceType', 'NONE')
    
    print(f"\n📏 TOLERANCE COMPARISON:")
    print(f"  Candidate 1: {tol1}")
    print(f"  Candidate 2: {tol2}")
    
    # 7. Confidence comparison
    conf1 = candidate1.get('confidence', 0.0)
    conf2 = candidate2.get('confidence', 0.0)
    
    print(f"\n✅ CONFIDENCE SCORES:")
    print(f"  Candidate 1: {conf1:.2f}")
    print(f"  Candidate 2: {conf2:.2f}")
    print(f"  Higher: Candidate {'1' if conf1 >= conf2 else '2'}")
    
    results["details"]["conf1"] = conf1
    results["details"]["conf2"] = conf2
    
    # === VERDICT AND RECOMMENDATION ===
    print(f"\n{'='*70}")
    print(f"⚖️  VERDICT AND RECOMMENDATION:")
    print(f"{'='*70}")
    
    location_close = results["details"].get("location_close")
    
    # Case 1: Exact duplicate (same text, same location, same source)
    if text_match and location_close and source_match:
        results["verdict"] = "EXACT_DUPLICATE"
        results["recommendation"] = "KEEP_ONE_DELETE_OTHER"
        print(f"✅ VERDICT: EXACT DUPLICATE")
        print(f"   - Same text, location, and source")
        print(f"   - Likely extraction error or duplicate processing")
        print(f"\n📋 RECOMMENDATION: Keep candidate with higher confidence, delete the other")
        print(f"   - Keep: Candidate {'1' if conf1 >= conf2 else '2'} (confidence: {max(conf1, conf2):.2f})")
        print(f"   - Delete: Candidate {'2' if conf1 >= conf2 else '1'} (confidence: {min(conf1, conf2):.2f})")
    
    # Case 2: Same dimension, different extraction methods (vector vs OCR)
    elif text_match and location_close and not source_match:
        results["verdict"] = "MULTI_SOURCE_SAME_DIMENSION"
        results["recommendation"] = "KEEP_HIGHEST_CONFIDENCE"
        print(f"✅ VERDICT: Same dimension extracted by different methods")
        print(f"   - Same text and location, different sources ({source1} vs {source2})")
        print(f"   - This is a fused result scenario")
        print(f"\n📋 RECOMMENDATION: Keep candidate with highest confidence")
        print(f"   - Keep: {source1 if conf1 >= conf2 else source2} extraction (confidence: {max(conf1, conf2):.2f})")
        print(f"   - Or mark as 'fused' and merge evidence")
    
    # Case 3: Same text, different locations
    elif text_match and not location_close:
        results["verdict"] = "SAME_TEXT_DIFFERENT_LOCATIONS"
        results["recommendation"] = "KEEP_BOTH"
        print(f"✅ VERDICT: Same text appears at different locations")
        print(f"   - Same specification appears multiple times in drawing")
        print(f"   - Distance: {results['details'].get('distance', 'N/A'):.4f}")
        print(f"\n📋 RECOMMENDATION: Keep both - likely different physical features")
        print(f"   - Feature 1: {text1} at location ({loc1.get('normX', '?'):.2f}, {loc1.get('normY', '?'):.2f})")
        print(f"   - Feature 2: {text2} at location ({loc2.get('normX', '?'):.2f}, {loc2.get('normY', '?'):.2f})")
    
    # Case 4: Same parameter type, different values
    elif param_match and not text_match:
        results["verdict"] = "SAME_PARAMETER_DIFFERENT_VALUES"
        results["recommendation"] = "KEEP_BOTH"
        print(f"✅ VERDICT: Same parameter type, different values")
        print(f"   - Both classified as '{param1}'")
        print(f"   - Different dimensions: '{text1}' vs '{text2}'")
        print(f"\n📋 RECOMMENDATION: Keep both - multiple instances of same feature type")
        print(f"   - Example: Multiple diameters or multiple widths in the part")
    
    # Case 5: Different parameters, need investigation
    else:
        results["verdict"] = "UNCLEAR_REQUIRES_REVIEW"
        results["recommendation"] = "MANUAL_REVIEW"
        print(f"⚠️  VERDICT: Unclear - requires manual review")
        print(f"   - Pattern doesn't match common duplicate scenarios")
        print(f"   - Text match: {text_match}, Location close: {location_close}, Source match: {source_match}")
        print(f"\n📋 RECOMMENDATION: Manual review by engineer")
        print(f"   - Review drawing context")
        print(f"   - Check if features are related")
        print(f"   - Determine if one should be deleted")
    
    print(f"{'='*70}\n")
    
    return results


def investigate_ambiguous_candidate(candidate: Dict[str, Any], candidate_name: str = "Candidate") -> Dict[str, Any]:
    """Investigate a single ambiguous candidate."""
    
    print(f"\n{'='*70}")
    print(f"INVESTIGATING AMBIGUOUS CANDIDATE: {candidate_name}")
    print(f"{'='*70}")
    
    text = candidate.get('originalDimensionText', '')
    value = candidate.get('nominalValue') or candidate.get('value')
    unit = candidate.get('unit', 'unknown')
    param = candidate.get('normalizedParameterName', 'unknown')
    is_incomplete = candidate.get('isIncomplete', False)
    source = candidate.get('source', 'unknown')
    confidence = candidate.get('confidence', 0.0)
    
    print(f"\n📝 DIMENSION TEXT: '{text}'")
    print(f"🔍 SOURCE: {source}")
    print(f"🔢 PARSED VALUE: {value}")
    print(f"📏 UNIT: {unit}")
    print(f"🏷️  PARAMETER: {param}")
    print(f"⚠️  INCOMPLETE: {is_incomplete}")
    print(f"✅ CONFIDENCE: {confidence:.2f}")
    
    results = {
        "candidate_name": candidate_name,
        "text": text,
        "verdict": "AMBIGUOUS",
        "possible_interpretations": [],
        "recommendation": "KEEP_AS_UNKNOWN"
    }
    
    # Analyze possible interpretations
    print(f"\n🔍 POSSIBLE INTERPRETATIONS:")
    
    # Check for quantity indicator (e.g., "20 X" = 20 pieces)
    if 'X' in text.upper() and value:
        print(f"  1. Quantity indicator: {value} pieces/items")
        results["possible_interpretations"].append({
            "type": "QUANTITY",
            "description": f"{value} pieces or items",
            "likelihood": "MEDIUM"
        })
    
    # Check for incomplete dimension (e.g., "20 X 30" split)
    if 'X' in text.upper() or 'x' in text:
        print(f"  2. Incomplete compound dimension: '{text}' may be part of '{text} 30' or '30 X {text}'")
        results["possible_interpretations"].append({
            "type": "INCOMPLETE_COMPOUND",
            "description": "Partial extraction of compound dimension like '20 X 30'",
            "likelihood": "HIGH"
        })
    
    # Check for OCR error
    if source == 'ocr' and len(text) < 5:
        print(f"  3. OCR extraction error: Short text from OCR may be incomplete")
        results["possible_interpretations"].append({
            "type": "OCR_ERROR",
            "description": "Incomplete or misread OCR text",
            "likelihood": "HIGH"
        })
    
    # Check for partial vector extraction
    if source == 'vector' and 'X' in text.upper():
        print(f"  4. Text split across vector spans: Nearby text may complete the dimension")
        results["possible_interpretations"].append({
            "type": "SPLIT_TEXT",
            "description": "Dimension text split across multiple text spans",
            "likelihood": "HIGH"
        })
    
    print(f"\n{'='*70}")
    print(f"⚖️  VERDICT: AMBIGUOUS - Insufficient evidence")
    print(f"{'='*70}")
    print(f"\n📋 RECOMMENDATION:")
    print(f"   ✅ KEEP as 'unknown' parameter")
    print(f"   ✅ MARK as incomplete=true")
    print(f"   ✅ FLAG for manual engineering review")
    print(f"   ✅ Engineer must examine drawing context to determine:")
    print(f"      - Is this a quantity (not a dimension)?")
    print(f"      - Is this part of a larger dimension?")
    print(f"      - Is this an OCR error that should be corrected?")
    print(f"      - Should this candidate be deleted?")
    print(f"\n⚠️  DO NOT AUTO-DELETE OR AUTO-MERGE")
    print(f"{'='*70}\n")
    
    return results


def main():
    """Run investigations on specific candidate pairs mentioned in requirements."""
    
    print("="*70)
    print("SKS ENGINEERING ANALYSIS - DUPLICATE INVESTIGATION")
    print("="*70)
    print("\nThis script investigates duplicate and ambiguous candidates")
    print("as specified in the improvement requirements.\n")
    
    # === Investigation 1: Candidates 3 and 4 (Both "15°~30°") ===
    
    candidate_3 = {
        "id": "candidate-3",
        "originalDimensionText": "15°~30°",
        "source": "vector",
        "normalizedParameterName": "angle",
        "nominalValue": 22.5,  # Midpoint of range
        "rangeMin": 15.0,
        "rangeMax": 30.0,
        "unit": "deg",
        "toleranceType": "RANGE",
        "confidence": 0.92,
        "location": {
            "normX": 0.45,
            "normY": 0.60,
            "bboxX0": 320.5,
            "bboxY0": 400.2
        }
    }
    
    candidate_4 = {
        "id": "candidate-4",
        "originalDimensionText": "15°~30°",
        "source": "ocr",
        "normalizedParameterName": "angle",
        "nominalValue": 22.5,
        "rangeMin": 15.0,
        "rangeMax": 30.0,
        "unit": "deg",
        "toleranceType": "RANGE",
        "confidence": 0.88,
        "location": {
            "normX": 0.46,
            "normY": 0.61,
            "bboxX0": 325.0,
            "bboxY0": 405.8
        }
    }
    
    result1 = investigate_candidate_pair(candidate_3, candidate_4, "Candidates 3 & 4 (15°~30°)")
    
    # === Investigation 2: Candidates 7 and 8 (Both width_across_corners) ===
    
    candidate_7 = {
        "id": "candidate-7",
        "originalDimensionText": "24.5",
        "source": "vector",
        "normalizedParameterName": "width_across_corners",
        "nominalValue": 24.5,
        "unit": "mm",
        "toleranceType": "NONE",
        "confidence": 0.85,
        "location": {
            "normX": 0.30,
            "normY": 0.40,
            "bboxX0": 200.0,
            "bboxY0": 280.0
        }
    }
    
    candidate_8 = {
        "id": "candidate-8",
        "originalDimensionText": "24.8",
        "source": "vector",
        "normalizedParameterName": "width_across_corners",
        "nominalValue": 24.8,
        "unit": "mm",
        "toleranceType": "NONE",
        "confidence": 0.83,
        "location": {
            "normX": 0.70,
            "normY": 0.40,
            "bboxX0": 480.0,
            "bboxY0": 282.0
        }
    }
    
    result2 = investigate_candidate_pair(candidate_7, candidate_8, "Candidates 7 & 8 (width_across_corners)")
    
    # === Investigation 3: Candidate 15 ("20 X" - Ambiguous) ===
    
    candidate_15 = {
        "id": "candidate-15",
        "originalDimensionText": "20 X",
        "source": "ocr",
        "normalizedParameterName": "unknown",
        "nominalValue": 20,
        "unit": "mm",
        "isIncomplete": True,
        "confidence": 0.0,  # AI did not classify
        "location": {
            "normX": 0.50,
            "normY": 0.50,
            "bboxX0": 350.0,
            "bboxY0": 350.0
        }
    }
    
    result3 = investigate_ambiguous_candidate(candidate_15, "Candidate 15 (20 X)")
    
    # === SUMMARY ===
    
    print("\n" + "="*70)
    print("INVESTIGATION SUMMARY")
    print("="*70)
    
    print(f"\n1. Candidates 3 & 4 (15°~30°):")
    print(f"   Verdict: {result1['verdict']}")
    print(f"   Recommendation: {result1['recommendation']}")
    
    print(f"\n2. Candidates 7 & 8 (width_across_corners):")
    print(f"   Verdict: {result2['verdict']}")
    print(f"   Recommendation: {result2['recommendation']}")
    
    print(f"\n3. Candidate 15 (20 X):")
    print(f"   Verdict: {result3['verdict']}")
    print(f"   Recommendation: {result3['recommendation']}")
    
    print(f"\n{'='*70}")
    print("Investigation complete. Review recommendations above.")
    print("="*70 + "\n")


if __name__ == "__main__":
    main()
