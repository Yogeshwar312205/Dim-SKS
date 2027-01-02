"""
Tolerance Parser for Layout Inspection Report (LIR) System
Parses various tolerance notations and calculates specification Min/Max values.
"""

import re
from typing import Dict, Optional, Tuple
from enum import Enum

class ToleranceType(str, Enum):
    """Tolerance type classification matching backend enum"""
    BILATERAL = "BILATERAL"           # ± notation (e.g., 70.00 ±0.60)
    UNILATERAL_PLUS = "UNILATERAL_PLUS"   # + only (e.g., 5.00 +0.30)
    UNILATERAL_MINUS = "UNILATERAL_MINUS"  # - only (e.g., ∅7.00 -0.36)
    ASYMMETRIC = "ASYMMETRIC"         # +/- with different values (e.g., 50.0 +0.2/-0.1)
    LIMIT = "LIMIT"                   # Min/Max limits (e.g., 10.00/9.78)
    RANGE = "RANGE"                   # Angle ranges (e.g., 15°~30°)
    NONE = "NONE"                     # No tolerance specified


def parse_tolerance(
    dimension_text: str,
    nominal_value: Optional[float],
    upper_tolerance: Optional[float],
    lower_tolerance: Optional[float],
    unit: str = "mm"
) -> Dict:
    """
    Parse tolerance notation and calculate specification Min/Max values.
    
    Args:
        dimension_text: Original dimension string from drawing (e.g., "70.00 ±0.60")
        nominal_value: Nominal/basic dimension value
        upper_tolerance: Upper deviation from nominal
        lower_tolerance: Lower deviation from nominal
        unit: Measurement unit
        
    Returns:
        Dict with keys:
            - specificationMin: float
            - specificationMax: float
            - toleranceType: ToleranceType enum value
            - nominalValue: float (original or derived)
            - parsedSuccessfully: bool
            - parseNotes: str (explanation of parsing logic)
    """
    
    result = {
        "specificationMin": None,
        "specificationMax": None,
        "toleranceType": ToleranceType.NONE,
        "nominalValue": nominal_value,
        "parsedSuccessfully": False,
        "parseNotes": ""
    }
    
    # Clean dimension text for parsing
    clean_text = dimension_text.strip() if dimension_text else ""
    
    # Handle None values
    nominal = nominal_value if nominal_value is not None else 0.0
    upper = upper_tolerance if upper_tolerance is not None else 0.0
    lower = lower_tolerance if lower_tolerance is not None else 0.0
    
    try:
        # Pattern 1: Bilateral tolerance (±)
        # Examples: "70.00 ±0.60", "∅ 50.0 ± 0.1"
        bilateral_pattern = r'([\d.]+)\s*[±]\s*([\d.]+)'
        bilateral_match = re.search(bilateral_pattern, clean_text)
        
        if bilateral_match and '±' in clean_text:
            nominal = float(bilateral_match.group(1))
            tolerance = float(bilateral_match.group(2))
            result["specificationMin"] = round(nominal - tolerance, 4)
            result["specificationMax"] = round(nominal + tolerance, 4)
            result["toleranceType"] = ToleranceType.BILATERAL
            result["nominalValue"] = nominal
            result["parsedSuccessfully"] = True
            result["parseNotes"] = f"Bilateral tolerance: {nominal} ±{tolerance}"
            return result
        
        # Pattern 2: Unilateral Plus (+) only
        # Examples: "5.00 +0.30", "10.0 + 0.2"
        # Must have + but NOT have - (to distinguish from asymmetric)
        if '+' in clean_text and '/' not in clean_text:
            # Check for asymmetric pattern first
            asymmetric_pattern = r'([\d.]+)\s*\+\s*([\d.]+)\s*/\s*-?\s*([\d.]+)'
            if not re.search(asymmetric_pattern, clean_text):
                plus_pattern = r'([\d.]+)\s*\+\s*([\d.]+)'
                plus_match = re.search(plus_pattern, clean_text)
                if plus_match:
                    nominal = float(plus_match.group(1))
                    plus_tol = float(plus_match.group(2))
                    result["specificationMin"] = nominal
                    result["specificationMax"] = round(nominal + plus_tol, 4)
                    result["toleranceType"] = ToleranceType.UNILATERAL_PLUS
                    result["nominalValue"] = nominal
                    result["parsedSuccessfully"] = True
                    result["parseNotes"] = f"Unilateral plus: {nominal} +{plus_tol}"
                    return result
        
        # Pattern 3: Unilateral Minus (-) only
        # Examples: "∅7.00 -0.36", "15.0 - 0.5"
        # Must have - but NOT have + or / (to distinguish from asymmetric and limit)
        if '-' in clean_text and '+' not in clean_text and '/' not in clean_text:
            # Look for pattern like "7.00 -0.36" (not a limit range)
            minus_pattern = r'([\d.]+)\s*-\s*([\d.]+)(?!\s*/)'
            minus_match = re.search(minus_pattern, clean_text)
            if minus_match:
                # Extract the two numbers
                first_num = float(minus_match.group(1))
                second_num = float(minus_match.group(2))
                
                # Determine if it's unilateral minus or limit notation
                # If second number is small relative to first (< 20%), treat as tolerance
                # Otherwise, treat as limit range
                if second_num < first_num * 0.2:
                    nominal = first_num
                    minus_tol = second_num
                    result["specificationMin"] = round(nominal - minus_tol, 4)
                    result["specificationMax"] = nominal
                    result["toleranceType"] = ToleranceType.UNILATERAL_MINUS
                    result["nominalValue"] = nominal
                    result["parsedSuccessfully"] = True
                    result["parseNotes"] = f"Unilateral minus: {nominal} -{minus_tol}"
                    return result
        
        # Pattern 4: Asymmetric tolerance (+/-)
        # Examples: "50.0 +0.2/-0.1", "100.0 +0.5 / -0.3"
        asymmetric_pattern = r'([\d.]+)\s*\+\s*([\d.]+)\s*/\s*-\s*([\d.]+)'
        asymmetric_match = re.search(asymmetric_pattern, clean_text)
        
        if asymmetric_match:
            nominal = float(asymmetric_match.group(1))
            plus_tol = float(asymmetric_match.group(2))
            minus_tol = float(asymmetric_match.group(3))
            result["specificationMin"] = round(nominal - minus_tol, 4)
            result["specificationMax"] = round(nominal + plus_tol, 4)
            result["toleranceType"] = ToleranceType.ASYMMETRIC
            result["nominalValue"] = nominal
            result["parsedSuccessfully"] = True
            result["parseNotes"] = f"Asymmetric: {nominal} +{plus_tol}/-{minus_tol}"
            return result
        
        # Pattern 5: Limit tolerance (/)
        # Examples: "10.00/9.78", "25.5/25.0", "0.50 / 0.30"
        limit_pattern = r'([\d.]+)\s*/\s*([\d.]+)'
        limit_match = re.search(limit_pattern, clean_text)
        
        if limit_match and '±' not in clean_text:
            upper_limit = float(limit_match.group(1))
            lower_limit = float(limit_match.group(2))
            
            # Determine which is min and max
            spec_min = min(upper_limit, lower_limit)
            spec_max = max(upper_limit, lower_limit)
            
            result["specificationMin"] = spec_min
            result["specificationMax"] = spec_max
            result["toleranceType"] = ToleranceType.LIMIT
            result["nominalValue"] = round((spec_min + spec_max) / 2, 4)
            result["parsedSuccessfully"] = True
            result["parseNotes"] = f"Limit tolerance: {spec_max}/{spec_min}"
            return result
        
        # Pattern 6: Angle range (~)
        # Examples: "15°~30°", "10° to 20°", "15° - 30°"
        range_patterns = [
            r'([\d.]+)\s*°\s*[~to\-]\s*([\d.]+)\s*°',
            r'([\d.]+)\s*°\s*to\s*([\d.]+)\s*°',
            r'([\d.]+)\s*°\s*-\s*([\d.]+)\s*°'
        ]
        
        for pattern in range_patterns:
            range_match = re.search(pattern, clean_text, re.IGNORECASE)
            if range_match:
                min_angle = float(range_match.group(1))
                max_angle = float(range_match.group(2))
                result["specificationMin"] = min_angle
                result["specificationMax"] = max_angle
                result["toleranceType"] = ToleranceType.RANGE
                result["nominalValue"] = round((min_angle + max_angle) / 2, 4)
                result["parsedSuccessfully"] = True
                result["parseNotes"] = f"Angle range: {min_angle}° to {max_angle}°"
                return result
        
        # Fallback: Use AI-provided tolerances if available
        if upper != 0.0 or lower != 0.0:
            # Determine tolerance type from values
            if upper == abs(lower) and upper > 0:
                # Bilateral: upper and lower have same magnitude
                result["toleranceType"] = ToleranceType.BILATERAL
                result["parseNotes"] = "Derived bilateral from AI tolerances"
            elif upper > 0 and lower == 0:
                result["toleranceType"] = ToleranceType.UNILATERAL_PLUS
                result["parseNotes"] = "Derived unilateral plus from AI tolerances"
            elif upper == 0 and lower < 0:
                result["toleranceType"] = ToleranceType.UNILATERAL_MINUS
                result["parseNotes"] = "Derived unilateral minus from AI tolerances"
            elif upper != 0 and lower != 0:
                result["toleranceType"] = ToleranceType.ASYMMETRIC
                result["parseNotes"] = "Derived asymmetric from AI tolerances"
            
            # Calculate min/max from nominal and tolerances
            # Note: lower_tolerance from AI is typically already negative
            lower_val = lower if lower < 0 else -abs(lower)
            result["specificationMin"] = round(nominal + lower_val, 4)
            result["specificationMax"] = round(nominal + upper, 4)
            result["nominalValue"] = nominal
            result["parsedSuccessfully"] = True
            return result
        
        # No tolerance found - basic dimension
        if nominal != 0.0:
            result["specificationMin"] = nominal
            result["specificationMax"] = nominal
            result["nominalValue"] = nominal
            result["toleranceType"] = ToleranceType.NONE
            result["parsedSuccessfully"] = True
            result["parseNotes"] = "No tolerance specified - using nominal as exact value"
            return result
        
        # Complete failure
        result["parseNotes"] = f"Unable to parse tolerance from: '{clean_text}'"
        return result
        
    except Exception as e:
        result["parseNotes"] = f"Parse error: {str(e)}"
        return result


def format_tolerance_display(spec_min: Optional[float], spec_max: Optional[float], 
                            tolerance_type: str, unit: str = "mm") -> str:
    """
    Format specification limits for display in LIR reports.
    
    Returns: Formatted string like "69.40 - 70.60 mm" or "5.00 +0.30 mm"
    """
    if spec_min is None or spec_max is None:
        return "N/A"
    
    if tolerance_type == ToleranceType.BILATERAL:
        nominal = (spec_min + spec_max) / 2
        tolerance = (spec_max - spec_min) / 2
        return f"{nominal:.2f} ±{tolerance:.2f} {unit}"
    elif tolerance_type == ToleranceType.UNILATERAL_PLUS:
        return f"{spec_min:.2f} +{spec_max - spec_min:.2f} {unit}"
    elif tolerance_type == ToleranceType.UNILATERAL_MINUS:
        return f"{spec_max:.2f} -{spec_max - spec_min:.2f} {unit}"
    elif tolerance_type == ToleranceType.RANGE:
        return f"{spec_min:.1f}° ~ {spec_max:.1f}°"
    else:
        # Default to min-max range
        return f"{spec_min:.2f} - {spec_max:.2f} {unit}"


# Test cases for validation
if __name__ == "__main__":
    test_cases = [
        # Bilateral
        ("70.00 ±0.60", 70.00, None, None, "mm", 69.40, 70.60, ToleranceType.BILATERAL),
        ("∅ 50.0 ± 0.1", 50.0, 0.1, -0.1, "mm", 49.9, 50.1, ToleranceType.BILATERAL),
        
        # Unilateral Plus
        ("5.00 +0.30", 5.00, 0.30, 0.0, "mm", 5.00, 5.30, ToleranceType.UNILATERAL_PLUS),
        ("10.0 + 0.2", 10.0, None, None, "mm", 10.0, 10.2, ToleranceType.UNILATERAL_PLUS),
        
        # Unilateral Minus
        ("∅7.00 -0.36", 7.00, None, None, "mm", 6.64, 7.00, ToleranceType.UNILATERAL_MINUS),
        ("15.0 - 0.5", 15.0, 0.0, -0.5, "mm", 14.5, 15.0, ToleranceType.UNILATERAL_MINUS),
        
        # Asymmetric
        ("50.0 +0.2/-0.1", 50.0, None, None, "mm", 49.9, 50.2, ToleranceType.ASYMMETRIC),
        
        # Limit
        ("10.00/9.78", None, None, None, "mm", 9.78, 10.00, ToleranceType.LIMIT),
        ("25.5 / 25.0", None, None, None, "mm", 25.0, 25.5, ToleranceType.LIMIT),
        
        # Angle Range
        ("15°~30°", None, None, None, "deg", 15.0, 30.0, ToleranceType.RANGE),
        ("10° to 20°", None, None, None, "deg", 10.0, 20.0, ToleranceType.RANGE),
    ]
    
    print("=" * 80)
    print("TOLERANCE PARSER TEST SUITE")
    print("=" * 80)
    
    passed = 0
    failed = 0
    
    for text, nominal, upper, lower, unit, expected_min, expected_max, expected_type in test_cases:
        result = parse_tolerance(text, nominal, upper, lower, unit)
        
        # Check if result matches expectations
        success = (
            result["parsedSuccessfully"] and
            abs(result["specificationMin"] - expected_min) < 0.01 and
            abs(result["specificationMax"] - expected_max) < 0.01 and
            result["toleranceType"] == expected_type
        )
        
        status = "✅ PASS" if success else "❌ FAIL"
        
        print(f"\n{status}: {text}")
        print(f"  Expected: Min={expected_min}, Max={expected_max}, Type={expected_type}")
        print(f"  Got:      Min={result['specificationMin']}, Max={result['specificationMax']}, Type={result['toleranceType']}")
        print(f"  Notes:    {result['parseNotes']}")
        
        if success:
            passed += 1
        else:
            failed += 1
    
    print("\n" + "=" * 80)
    print(f"RESULTS: {passed} passed, {failed} failed out of {len(test_cases)} tests")
    print("=" * 80)
