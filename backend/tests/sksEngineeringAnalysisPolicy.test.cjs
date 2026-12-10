const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  canInitiateSksEngineeringAnalysis,
  canReviewEngineeringInterpretation,
  parseEngineeringAnalysisOutput,
  parseEngineeringReviewRequest
} = require('../dist/services/sksEngineeringAnalysisPolicy');

const analysisOutput = {
  drawingMetadata: { drawingName: 'Drawing.pdf' },
  pageNumber: 1,
  model: 'Gemini Vision',
  reviewStatus: 'UNVERIFIED',
  items: [{
    originalDimensionText: 'Ø20.8',
    normalizedParameterName: 'flange_diameter',
    value: 20.8,
    unit: 'mm',
    pageNumber: 1,
    viewReference: 'DETAIL_A',
    viewReferenceSource: 'provided_metadata',
    location: { bbox: { x0: 0.2, y0: 0.3, x1: 0.25, y1: 0.32 } },
    source: 'vector',
    confidence: 0.91,
    explanation: 'The callout points to the flange edge.',
    reviewStatus: 'UNVERIFIED'
  }],
  warnings: []
};

test('only INSPECTOR, ENGINEER, and ADMIN can initiate analysis', () => {
  assert.equal(canInitiateSksEngineeringAnalysis('INSPECTOR'), true);
  assert.equal(canInitiateSksEngineeringAnalysis('ENGINEER'), true);
  assert.equal(canInitiateSksEngineeringAnalysis('ADMIN'), true);
  assert.equal(canInitiateSksEngineeringAnalysis('VIEWER'), false);
});

test('only ENGINEER and ADMIN can review interpretations', () => {
  assert.equal(canReviewEngineeringInterpretation('ENGINEER'), true);
  assert.equal(canReviewEngineeringInterpretation('ADMIN'), true);
  assert.equal(canReviewEngineeringInterpretation('INSPECTOR'), false);
  assert.equal(canReviewEngineeringInterpretation('VIEWER'), false);
});

test('analysis output requires structured, unverified candidates', () => {
  assert.equal(parseEngineeringAnalysisOutput(analysisOutput).items.length, 1);
  assert.equal(parseEngineeringAnalysisOutput({
    ...analysisOutput,
    reviewStatus: 'ACCEPT'
  }), null);
  assert.equal(parseEngineeringAnalysisOutput({
    ...analysisOutput,
    items: [{ ...analysisOutput.items[0], confidence: 1.5 }]
  }), null);
});

test('review requests keep corrections separate and require a complete correction', () => {
  assert.equal(parseEngineeringReviewRequest({ decision: 'ACCEPT' }).decision, 'ACCEPT');
  assert.equal(parseEngineeringReviewRequest({ decision: 'REJECT' }).decision, 'REJECT');
  assert.equal(parseEngineeringReviewRequest({
    decision: 'CORRECT',
    correction: {
      normalizedParameterName: 'diameter',
      value: 20,
      unit: 'mm',
      pageNumber: 1,
      viewReference: 'FRONT'
    }
  }).correction.value, 20);
  assert.equal(parseEngineeringReviewRequest({
    decision: 'CORRECT',
    correction: { normalizedParameterName: 'diameter' }
  }), null);
  assert.equal(parseEngineeringReviewRequest({
    decision: 'ACCEPT',
    correction: { normalizedParameterName: 'diameter' }
  }), null);
  assert.equal(parseEngineeringReviewRequest({
    decision: 'CORRECT',
    correction: {
      normalizedParameterName: 'sks_characteristic_1',
      value: 20,
      unit: 'mm',
      pageNumber: 1,
      viewReference: 'FRONT'
    }
  }), null);
  assert.equal(parseEngineeringReviewRequest({
    decision: 'CORRECT',
    correction: {
      normalizedParameterName: 'diameter',
      originalDimensionText: 'rewritten',
      value: 20,
      unit: 'mm',
      pageNumber: 1,
      viewReference: 'FRONT'
    }
  }), null);
});
