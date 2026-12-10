import base64
import binascii
import os
from io import BytesIO
from typing import Any, Dict, List, Optional

import fitz
from fastapi import APIRouter, HTTPException
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, Field

from app.services.engineering_intelligence import (
    EngineeringAnalysisError,
    EngineeringAnalysisInputError,
    analyze_page,
)


router = APIRouter(prefix="/api/engineering", tags=["Engineering Intelligence"])
MAX_IMAGE_BYTES = 12 * 1024 * 1024
MAX_IMAGE_PIXELS = 40_000_000
MAX_CANDIDATES = 500


class EngineeringAnalysisRequest(BaseModel):
    filePath: Optional[str] = None
    pageNumber: int = 1
    imageBase64: Optional[str] = None
    drawingMetadata: Dict[str, Any] = Field(default_factory=dict)
    vectorResults: List[Dict[str, Any]] = Field(default_factory=list)
    ocrResults: List[Dict[str, Any]] = Field(default_factory=list)
    fusedResults: List[Dict[str, Any]] = Field(default_factory=list)


def _decode_page_image(image_base64: str) -> Image.Image:
    if len(image_base64) > (MAX_IMAGE_BYTES * 4 // 3) + 256:
        raise HTTPException(
            status_code=413,
            detail=f"Encoded page image must be no larger than {MAX_IMAGE_BYTES} bytes.",
        )
    encoded = image_base64.split(",", 1)[1] if image_base64.startswith("data:") else image_base64
    try:
        image_bytes = base64.b64decode(encoded, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise HTTPException(status_code=422, detail="imageBase64 must contain valid base64.") from exc
    if not image_bytes or len(image_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"Decoded page image must be no larger than {MAX_IMAGE_BYTES} bytes.",
        )
    try:
        with Image.open(BytesIO(image_bytes)) as source:
            source.verify()
        with Image.open(BytesIO(image_bytes)) as source:
            if source.width * source.height > MAX_IMAGE_PIXELS:
                raise HTTPException(
                    status_code=413,
                    detail="Page image dimensions exceed the supported pixel limit.",
                )
            image = source.convert("RGB")
    except (UnidentifiedImageError, OSError) as exc:
        raise HTTPException(status_code=422, detail="imageBase64 is not a valid image.") from exc
    image.thumbnail((2048, 2048))
    return image


def _render_pdf_page(file_path: str, page_number: int) -> Image.Image:
    if not os.path.isfile(file_path):
        raise HTTPException(status_code=404, detail=f"PDF file not found at {file_path}")
    try:
        with fitz.open(file_path) as document:
            if page_number < 1 or page_number > len(document):
                raise HTTPException(status_code=422, detail="Invalid page number.")
            page = document[page_number - 1]
            pixmap = page.get_pixmap(dpi=150, alpha=False)
            image = Image.frombytes("RGB", (pixmap.width, pixmap.height), pixmap.samples)
    except HTTPException:
        raise
    except (fitz.FileDataError, OSError) as exc:
        raise HTTPException(status_code=422, detail=f"Unable to render PDF page: {exc}") from exc
    image.thumbnail((2048, 2048))
    return image


@router.post("/analyze")
async def analyze_engineering_page(req: EngineeringAnalysisRequest):
    candidate_count = (
        len(req.vectorResults) + len(req.ocrResults) + len(req.fusedResults)
    )
    if candidate_count > MAX_CANDIDATES:
        raise HTTPException(
            status_code=413,
            detail=f"At most {MAX_CANDIDATES} dimension candidates may be analyzed at once.",
        )
    if req.pageNumber < 1:
        raise HTTPException(status_code=422, detail="pageNumber must be at least 1.")
    if not req.imageBase64 and not req.filePath:
        raise HTTPException(
            status_code=422,
            detail="Provide imageBase64 or filePath so analysis can use the page image.",
        )

    image = (
        _decode_page_image(req.imageBase64)
        if req.imageBase64
        else _render_pdf_page(req.filePath or "", req.pageNumber)
    )
    try:
        return await analyze_page(
            drawing_metadata=req.drawingMetadata,
            page_number=req.pageNumber,
            image=image,
            vector_results=req.vectorResults,
            ocr_results=req.ocrResults,
            fused_results=req.fusedResults,
        )
    except EngineeringAnalysisInputError as exc:
        print(f"❌ [Engineering Analysis] Input error: {exc}")
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except EngineeringAnalysisError as exc:
        message = str(exc)
        print(f"❌ [Engineering Analysis] Service error: {exc}")
        import traceback
        traceback.print_exc()
        status_code = 503 if "configured Gemini Vision API key" in message else 502
        raise HTTPException(status_code=status_code, detail=message) from exc
    except Exception as exc:
        print(f"❌ [Engineering Analysis] Unexpected error: {exc}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Unexpected error: {str(exc)}") from exc
