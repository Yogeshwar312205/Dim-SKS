import asyncio
import unittest
from unittest.mock import patch

from app.services import engineering_intelligence as intelligence


class FakeImage:
    def convert(self, mode):
        return self


def _candidate(text="Ø20.8", **overrides):
    candidate = {
        "rawText": text,
        "nominalValue": 20.8,
        "unit": "mm",
        "pageNumber": 1,
        "bbox": {"x0": 0.2, "y0": 0.3, "x1": 0.25, "y1": 0.32},
        "normX": 0.225,
        "normY": 0.31,
        "viewId": "DETAIL_A",
    }
    candidate.update(overrides)
    return candidate


class EngineeringIntelligenceTests(unittest.TestCase):
    def run_analysis(self, response, **kwargs):
        async def fake_classify(image, drawing_metadata, candidates):
            self.assertIsInstance(image, FakeImage)
            return response

        patcher = patch.object(intelligence, "_classify_with_gemini", fake_classify)
        patcher.start()
        self.addCleanup(patcher.stop)
        return asyncio.run(
            intelligence.analyze_page(
                drawing_metadata=kwargs.pop("drawing_metadata", {}),
                page_number=kwargs.pop("page_number", 1),
                image=FakeImage(),
                **kwargs,
            )
        )

    def test_classification_preserves_source_evidence_and_unverified_state(self):
        result = self.run_analysis(
            {
                "items": [
                    {
                        "candidateId": "vector-0",
                        "parameterName": "flange_diameter",
                        "confidence": 0.91,
                        "viewReference": "DETAIL_A",
                        "explanation": "Diameter callout points to the flange edge.",
                    }
                ]
            },
            drawing_metadata={"drawingNumber": "DRG-1"},
            vector_results=[_candidate()],
        )

        item = result["items"][0]
        self.assertEqual(item["originalDimensionText"], "Ø20.8")
        self.assertEqual(item["normalizedParameterName"], "flange_diameter")
        self.assertEqual(item["value"], 20.8)
        self.assertEqual(item["unit"], "mm")
        self.assertEqual(item["pageNumber"], 1)
        self.assertEqual(item["viewReference"], "DETAIL_A")
        self.assertEqual(item["location"]["bbox"], _candidate()["bbox"])
        self.assertEqual(item["confidence"], 0.91)
        self.assertEqual(item["reviewStatus"], "UNVERIFIED")
        self.assertEqual(result["reviewStatus"], "UNVERIFIED")

    def test_missing_units_are_not_inferred_and_unreturned_candidates_are_flagged(self):
        result = self.run_analysis(
            {"items": []},
            page_number=2,
            ocr_results=[_candidate("25", nominalValue=25, unit=None, viewId=None)],
        )

        item = result["items"][0]
        self.assertEqual(item["normalizedParameterName"], "unknown")
        self.assertEqual(item["value"], 25.0)
        self.assertIsNone(item["unit"])
        self.assertEqual(item["viewReference"], "unknown")
        self.assertEqual(item["confidence"], 0.0)
        self.assertEqual(item["reviewStatus"], "UNVERIFIED")
        self.assertTrue(result["warnings"])

    def test_invalid_model_candidate_reference_fails_explicitly(self):
        with self.assertRaisesRegex(
            intelligence.EngineeringAnalysisError, "unknown candidate"
        ):
            self.run_analysis(
                {
                    "items": [
                        {
                            "candidateId": "not-supplied",
                            "parameterName": "diameter",
                            "confidence": 0.8,
                            "viewReference": "unknown",
                            "explanation": "Unsupported candidate.",
                        }
                    ]
                },
                vector_results=[_candidate()],
            )

    def test_invalid_model_parameter_fails_explicitly(self):
        with self.assertRaisesRegex(
            intelligence.EngineeringAnalysisError, "Unsupported parameter"
        ):
            self.run_analysis(
                {
                    "items": [
                        {
                            "candidateId": "vector-0",
                            "parameterName": "sks_characteristic_1",
                            "confidence": 0.8,
                            "viewReference": "unknown",
                            "explanation": "Unsupported mapping.",
                        }
                    ]
                },
                vector_results=[_candidate()],
            )

    def test_empty_evidence_is_rejected(self):
        with self.assertRaisesRegex(
            intelligence.EngineeringAnalysisError, "No usable"
        ):
            asyncio.run(
                intelligence.analyze_page(
                    drawing_metadata={},
                    page_number=1,
                    image=FakeImage(),
                )
            )
