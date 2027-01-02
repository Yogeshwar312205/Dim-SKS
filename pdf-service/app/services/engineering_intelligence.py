"""Evidence-grounded engineering parameter classification."""

import asyncio
import json
import math
from typing import Any, Dict, List, Optional, Tuple

PARAMETER_NAMES = {
    "overall_length",
    "linear_length",
    "width_across_flats",
    "width_across_corners",
    "diameter",
    "bearing_diameter",
    "flange_diameter",
    "flange_thickness",
    "head_height",
    "thread_diameter",
    "thread_pitch",
    "thread_length",
    "thread_runout",
    "dog_point_diameter",
    "dog_point_length",
    "radius",
    "angle",
    "unknown",
}

_PROMPT = """Classify engineering drawing evidence using the supplied page image and
dimension candidates. Return JSON only with this shape:
{"items":[{"candidateId":"...","parameterName":"...","confidence":0.0,
"viewReference":"...","explanation":"..."}]}

Use only candidate IDs supplied below. Never invent or rewrite dimension text, a
measurement value, unit, tolerance, specification, inspection method, or characteristic
mapping. Select parameterName only from:
overall_length, linear_length, width_across_flats, width_across_corners, diameter,
bearing_diameter, flange_diameter, flange_thickness, head_height, thread_diameter,
thread_pitch, thread_length, thread_runout, dog_point_diameter, dog_point_length,
radius, angle, unknown.
If the parameter or drawing view is not supported by the image and evidence, use
"unknown". viewReference must be an existing view reference from the metadata/candidates
or a clearly readable drawing label; otherwise use "unknown". Keep explanations brief
and tie them to visible evidence. These are unverified suggestions, not approved
engineering or inspection instructions.

Drawing metadata and dimension evidence:
"""


class EngineeringAnalysisError(RuntimeError):
    """Raised when analysis input or the vision response is unusable."""


class EngineeringAnalysisInputError(EngineeringAnalysisError):
    """Raised when the submitted evidence cannot be analyzed."""


def _finite_number(value: Any) -> Optional[float]:
    if isinstance(value, bool):
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if math.isfinite(number) else None


def _candidate_value(candidate: Dict[str, Any], text: str) -> Optional[float]:
    value = _finite_number(candidate.get("nominalValue"))
    if value is not None:
        return value

    from app.services import pdf_extractor

    parsed = pdf_extractor.parse_dimension_string(text, allow_small_nominal=True)
    if parsed and parsed.get("found"):
        return _finite_number(parsed.get("nominalValue"))
    return None


def _candidate_unit(candidate: Dict[str, Any], text: str) -> Optional[str]:
    unit = candidate.get("unit")
    if isinstance(unit, str) and unit.strip():
        return unit.strip()
    if "°" in text or "º" in text:
        return "deg"
    lowered = text.lower()
    if "mm" in lowered:
        return "mm"
    if "inch" in lowered or '"' in text:
        return "in"
    return None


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

            page_number = result.get("pageNumber")
            candidates.append(
                {
                    "candidateId": f"{source}-{index}",
                    "source": source,
                    "originalDimensionText": text,
                    "value": _candidate_value(result, text),
                    "unit": _candidate_unit(result, text),
                    "pageNumber": page_number,
                    "viewReference": result.get("viewId"),
                    "location": {
                        "bbox": result.get("bbox"),
                        "normX": result.get("normX"),
                        "normY": result.get("normY"),
                    },
                    "sourceEvidence": result,
                    # LIR fields - preserve from extraction
                    "nominalValue": result.get("nominalValue"),
                    "specificationMin": result.get("specificationMin"),
                    "specificationMax": result.get("specificationMax"),
                    "toleranceType": result.get("toleranceType"),
                    "recommendedMeasuringTool": result.get("recommendedMeasuringTool"),
                    "originalAIExtraction": result.get("originalAIExtraction"),
                }
            )
    return candidates, warnings


async def _classify_with_gemini(
    image: Any,
    drawing_metadata: Dict[str, Any],
    candidates: List[Dict[str, Any]],
) -> Dict[str, Any]:
    from app.services import pdf_extractor

    client = pdf_extractor.key_pool.get_client()
    if not client:
        raise EngineeringAnalysisError(
            "Engineering analysis requires a configured Gemini Vision API key."
        )

    prompt = _PROMPT + json.dumps(
        {
            "drawing": drawing_metadata,
            "candidates": [
                {
                    key: candidate[key]
                    for key in (
                        "candidateId",
                        "originalDimensionText",
                        "value",
                        "unit",
                        "pageNumber",
                        "viewReference",
                        "location",
                        "source",
                    )
                }
                for candidate in candidates
            ],
        },
        ensure_ascii=False,
    )

    # Retry logic with key rotation for 503 errors
    max_retries = 3
    retry_count = 0
    wait_time = 2.0
    
    while retry_count <= max_retries:
        try:
            async with pdf_extractor.semaphore:
                response = await asyncio.wait_for(
                    asyncio.to_thread(
                        pdf_extractor._sync_gemini_call,
                        client,
                        image,
                        prompt,
                    ),
                    timeout=240,  # 4 minutes - Gemini can be slow with complex engineering analysis
                )
            break  # Success, exit retry loop
        except asyncio.TimeoutError as exc:
            raise EngineeringAnalysisError("Engineering vision analysis timed out after 240 seconds.") from exc
        except Exception as exc:
            error_str = str(exc)
            # Check if it's a 503 or rate limit error
            if ('503' in error_str or 'high demand' in error_str.lower() or 
                '429' in error_str or 'rate' in error_str.lower()) and retry_count < max_retries:
                retry_count += 1
                print(f"⏳ [Engineering Analysis] {exc.__class__.__name__} error, waiting {wait_time}s before retry {retry_count}/{max_retries}...")
                await asyncio.sleep(wait_time)
                # Rotate to next API key
                if pdf_extractor.key_pool.rotate_key():
                    print(f"🔄 [Engineering Analysis] Rotated API key")
                    client = pdf_extractor.key_pool.get_client()
                    if not client:
                        raise EngineeringAnalysisError("No working Gemini API keys available after rotation.") from exc
                wait_time *= 2  # Exponential backoff
                continue
            else:
                # Non-retryable error or max retries exceeded
                raise EngineeringAnalysisError(
                    f"Engineering vision analysis failed: {exc}"
                ) from exc

    response_text = getattr(response, "text", None)
    if not isinstance(response_text, str) or not response_text.strip():
        raise EngineeringAnalysisError(
            "Engineering vision model returned an empty response."
        )
    try:
        data = json.loads(response_text)
    except json.JSONDecodeError as exc:
        raise EngineeringAnalysisError(
            "Engineering vision model returned invalid JSON."
        ) from exc
    if not isinstance(data, dict) or not isinstance(data.get("items"), list):
        raise EngineeringAnalysisError(
            "Engineering vision response must contain an items array."
        )
    data["model"] = pdf_extractor.VISION_MODEL
    return data


def _normalise_classifications(
    candidates: List[Dict[str, Any]],
    model_items: List[Dict[str, Any]],
    page_number: int,
) -> Tuple[List[Dict[str, Any]], List[str]]:
    by_id = {candidate["candidateId"]: candidate for candidate in candidates}
    classified: Dict[str, Dict[str, Any]] = {}
    warnings: List[str] = []

    for item in model_items:
        if not isinstance(item, dict):
            raise EngineeringAnalysisError(
                "Engineering vision response contains a non-object item."
            )
        candidate_id = item.get("candidateId")
        if candidate_id not in by_id:
            raise EngineeringAnalysisError(
                "Engineering vision response referenced an unknown candidate."
            )
        parameter_name = item.get("parameterName")
        if parameter_name not in PARAMETER_NAMES:
            raise EngineeringAnalysisError(
                f"Unsupported parameter classification for {candidate_id}."
            )
        confidence = _finite_number(item.get("confidence"))
        if confidence is None or confidence < 0 or confidence > 1:
            raise EngineeringAnalysisError(
                f"Invalid confidence score for {candidate_id}."
            )
        explanation = item.get("explanation")
        if not isinstance(explanation, str) or not explanation.strip():
            raise EngineeringAnalysisError(
                f"Missing explanation for {candidate_id}."
            )

        source = by_id[candidate_id]
        view_reference = item.get("viewReference")
        if not isinstance(view_reference, str) or not view_reference.strip():
            view_reference = source.get("viewReference") or "unknown"
            view_reference_source = (
                "provided_metadata" if view_reference != "unknown" else "unresolved"
            )
        elif source.get("viewReference") == view_reference:
            view_reference_source = "provided_metadata"
        else:
            view_reference_source = "ai_visual_suggestion"

        classified[candidate_id] = {
            "originalDimensionText": source["originalDimensionText"],
            "normalizedParameterName": parameter_name,
            "value": source["value"],
            "unit": source["unit"],
            "pageNumber": source.get("pageNumber") or page_number,
            "viewReference": view_reference,
            "viewReferenceSource": view_reference_source,
            "location": source["location"],
            "source": source["source"],
            "confidence": confidence,
            "explanation": explanation.strip(),
            "reviewStatus": "UNVERIFIED",
            # LIR fields - preserve from extraction
            "nominalValue": source.get("nominalValue"),
            "specificationMin": source.get("specificationMin"),
            "specificationMax": source.get("specificationMax"),
            "toleranceType": source.get("toleranceType"),
            "recommendedMeasuringTool": source.get("recommendedMeasuringTool"),
            "originalAIExtraction": source.get("originalAIExtraction"),
        }

    results = []
    for candidate in candidates:
        candidate_id = candidate["candidateId"]
        result = classified.get(candidate_id)
        if result is None:
            warnings.append(
                f"No classification returned for {candidate_id}; manual review required."
            )
            result = {
                "originalDimensionText": candidate["originalDimensionText"],
                "normalizedParameterName": "unknown",
                "value": candidate["value"],
                "unit": candidate["unit"],
                "pageNumber": candidate.get("pageNumber") or page_number,
                "viewReference": candidate.get("viewReference") or "unknown",
                "viewReferenceSource": (
                    "provided_metadata"
                    if candidate.get("viewReference")
                    else "unresolved"
                ),
                "location": candidate["location"],
                "source": candidate["source"],
                "confidence": 0.0,
                "explanation": (
                    "The model did not classify this supplied evidence; "
                    "manual review is required."
                ),
                "reviewStatus": "UNVERIFIED",
                # LIR fields - preserve from extraction even if not classified
                "nominalValue": candidate.get("nominalValue"),
                "specificationMin": candidate.get("specificationMin"),
                "specificationMax": candidate.get("specificationMax"),
                "toleranceType": candidate.get("toleranceType"),
                "recommendedMeasuringTool": candidate.get("recommendedMeasuringTool"),
                "originalAIExtraction": candidate.get("originalAIExtraction"),
            }
        results.append(result)
    return results, warnings


async def analyze_page(
    *,
    drawing_metadata: Dict[str, Any],
    page_number: int,
    image: Any,
    vector_results: Optional[List[Dict[str, Any]]] = None,
    ocr_results: Optional[List[Dict[str, Any]]] = None,
    fused_results: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Classify supplied dimension evidence against a rendered drawing page."""
    candidates, warnings = _make_candidates(
        vector_results or [],
        ocr_results or [],
        fused_results or [],
    )
    if not candidates:
        raise EngineeringAnalysisInputError(
            "No usable vector, OCR, or fused dimension evidence was supplied."
        )

    model_response = await _classify_with_gemini(
        image.convert("RGB"),
        drawing_metadata,
        candidates,
    )
    items, model_warnings = _normalise_classifications(
        candidates,
        model_response["items"],
        page_number,
    )
    return {
        "drawingMetadata": drawing_metadata,
        "pageNumber": page_number,
        "model": model_response.get("model", "Gemini Vision"),
        "reviewStatus": "UNVERIFIED",
        "items": items,
        "warnings": warnings + model_warnings,
    }
