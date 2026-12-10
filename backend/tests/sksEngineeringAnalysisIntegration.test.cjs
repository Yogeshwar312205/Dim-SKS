const assert = require('node:assert/strict');
const { test, before, after } = require('node:test');
const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

// Test database path (temporary, separate from production)
const TEST_DB_PATH = path.join(__dirname, '..', 'prisma', 'test-integration.db');
const SCHEMA_PATH = path.join(__dirname, '..', 'prisma', 'schema.prisma');

// Create test database connection
const testDb = new PrismaClient({
  datasources: {
    db: {
      url: `file:${TEST_DB_PATH}`
    }
  }
});

// Mock extraction data (controlled, no Gemini API calls)
const mockExtractionInput = {
  inspectionSessionId: null, // Will be set in setup
  drawingId: null,
  drawingMetadata: {
    drawingName: 'Test Drawing',
    drawingRevision: 'Rev A',
    partNumber: 'TEST-001',
    partName: 'Test Part'
  },
  pageNumber: 1,
  extractionMode: 'vector',
  vectorResults: [
    { rawText: 'Ø20.8', nominalValue: 20.8, unit: 'mm' },
    { rawText: '14.00', nominalValue: 14.0, unit: 'mm' }
  ],
  ocrResults: [],
  fusedResults: []
};

const mockAnalysisOutput = {
  drawingMetadata: mockExtractionInput.drawingMetadata,
  pageNumber: 1,
  model: 'Mock Model',
  reviewStatus: 'UNVERIFIED',
  items: [
    {
      originalDimensionText: 'Ø20.8',
      normalizedParameterName: 'flange_diameter',
      value: 20.8,
      unit: 'mm',
      pageNumber: 1,
      viewReference: 'FRONT',
      viewReferenceSource: 'provided_metadata',
      location: { bbox: { x0: 0.1, y0: 0.2, x1: 0.15, y1: 0.22 } },
      source: 'vector',
      confidence: 0.95,
      explanation: 'Flange diameter callout',
      reviewStatus: 'UNVERIFIED'
    },
    {
      originalDimensionText: '14.00',
      normalizedParameterName: 'width_across_flats',
      value: 14.0,
      unit: 'mm',
      pageNumber: 1,
      viewReference: 'FRONT',
      viewReferenceSource: 'provided_metadata',
      location: { bbox: { x0: 0.3, y0: 0.4, x1: 0.35, y1: 0.42 } },
      source: 'vector',
      confidence: 0.92,
      explanation: 'Width across flats measurement',
      reviewStatus: 'UNVERIFIED'
    }
  ],
  warnings: []
};

// Test fixtures
let testUser;
let testDrawing;
let testSession;
let testWorkspace;

before(async () => {
  // Remove existing test database
  if (fs.existsSync(TEST_DB_PATH)) {
    fs.unlinkSync(TEST_DB_PATH);
  }

  // Create test database schema using Prisma migrate
  const { execSync } = require('child_process');
  execSync(
    `npx prisma db push --skip-generate`,
    {
      cwd: path.join(__dirname, '..'),
      env: { ...process.env, DATABASE_URL: `file:${TEST_DB_PATH}` },
      stdio: 'inherit'
    }
  );

  // Create test fixtures
  testUser = await testDb.user.create({
    data: {
      name: 'Test Engineer',
      email: 'engineer@test.com',
      passwordHash: 'test-hash',
      role: 'ENGINEER'
    }
  });

  testDrawing = await testDb.drawing.create({
    data: {
      name: 'Test Drawing.pdf',
      filePath: '/uploads/test-drawing.pdf',
      revision: 'Rev A',
      pageCount: 1,
      uploadedById: testUser.id
    }
  });

  testSession = await testDb.inspectionSession.create({
    data: {
      drawingId: testDrawing.id,
      name: 'Test Session',
      partNumber: 'TEST-001',
      partName: 'Test Part',
      revision: 'Rev A',
      batchNumber: 'BATCH-001',
      status: 'IN_PROGRESS',
      createdById: testUser.id
    }
  });

  testWorkspace = await testDb.sksWorkspace.create({
    data: {
      inspectionSessionId: testSession.id,
      registeredById: testUser.id,
      registrationSource: 'TEST'
    }
  });

  // Update mock data with actual IDs
  mockExtractionInput.inspectionSessionId = testSession.id;
  mockExtractionInput.drawingId = testDrawing.id;
});

after(async () => {
  await testDb.$disconnect();
  
  // Clean up test database
  if (fs.existsSync(TEST_DB_PATH)) {
    fs.unlinkSync(TEST_DB_PATH);
  }
});

test('1. Create an engineering analysis run', async () => {
  const run = await testDb.engineeringAnalysisRun.create({
    data: {
      sksWorkspaceId: testWorkspace.id,
      initiatedById: testUser.id,
      pageNumber: mockAnalysisOutput.pageNumber,
      extractionMode: 'vector',
      extractionInput: JSON.stringify(mockExtractionInput),
      aiOutput: JSON.stringify(mockAnalysisOutput),
      candidates: {
        create: mockAnalysisOutput.items.map((item, index) => ({
          candidateIndex: index,
          originalDimensionText: item.originalDimensionText,
          normalizedParameterName: item.normalizedParameterName,
          value: item.value,
          unit: item.unit,
          pageNumber: item.pageNumber,
          viewReference: item.viewReference,
          viewReferenceSource: item.viewReferenceSource,
          location: JSON.stringify(item.location),
          source: item.source,
          confidence: item.confidence,
          explanation: item.explanation
        }))
      }
    },
    include: {
      candidates: { orderBy: { candidateIndex: 'asc' } }
    }
  });

  assert.ok(run.id, 'Run should have an ID');
  assert.equal(run.sksWorkspaceId, testWorkspace.id);
  assert.equal(run.initiatedById, testUser.id);
  assert.equal(run.pageNumber, 1);
  assert.equal(run.extractionMode, 'vector');
  assert.equal(run.candidates.length, 2, 'Should have 2 candidates');
});

test('2. Persist candidates with correct data', async () => {
  const run = await testDb.engineeringAnalysisRun.findFirst({
    where: { sksWorkspaceId: testWorkspace.id },
    include: { candidates: { orderBy: { candidateIndex: 'asc' } } }
  });

  assert.ok(run, 'Run should exist');
  assert.equal(run.candidates.length, 2);

  const candidate1 = run.candidates[0];
  assert.equal(candidate1.candidateIndex, 0);
  assert.equal(candidate1.originalDimensionText, 'Ø20.8');
  assert.equal(candidate1.normalizedParameterName, 'flange_diameter');
  assert.equal(candidate1.value, 20.8);
  assert.equal(candidate1.unit, 'mm');
  assert.equal(candidate1.confidence, 0.95);

  const candidate2 = run.candidates[1];
  assert.equal(candidate2.candidateIndex, 1);
  assert.equal(candidate2.originalDimensionText, '14.00');
  assert.equal(candidate2.normalizedParameterName, 'width_across_flats');
});

test('3. Retrieve run and candidates', async () => {
  const run = await testDb.engineeringAnalysisRun.findFirst({
    where: { sksWorkspaceId: testWorkspace.id },
    include: {
      candidates: { orderBy: { candidateIndex: 'asc' } },
      initiatedBy: { select: { id: true, name: true } },
      workspace: true
    }
  });

  assert.ok(run, 'Run should be retrievable');
  assert.equal(run.initiatedBy.name, 'Test Engineer');
  assert.equal(run.workspace.inspectionSessionId, testSession.id);
  assert.equal(run.candidates.length, 2);
});

test('4. List analysis runs for a workspace', async () => {
  // Create a second run
  await testDb.engineeringAnalysisRun.create({
    data: {
      sksWorkspaceId: testWorkspace.id,
      initiatedById: testUser.id,
      pageNumber: 1,
      extractionMode: 'auto',
      extractionInput: JSON.stringify(mockExtractionInput),
      aiOutput: JSON.stringify(mockAnalysisOutput)
    }
  });

  const runs = await testDb.engineeringAnalysisRun.findMany({
    where: { sksWorkspaceId: testWorkspace.id },
    orderBy: [{ createdAt: 'desc' }],
    include: {
      _count: { select: { candidates: true } }
    }
  });

  assert.equal(runs.length, 2, 'Should have 2 runs');
  assert.ok(runs[0].createdAt >= runs[1].createdAt, 'Runs should be ordered by newest first');
});

test('5. Accept a candidate with an authorized reviewer', async () => {
  const candidate = await testDb.engineeringAnalysisCandidate.findFirst({
    where: {
      analysisRun: { sksWorkspaceId: testWorkspace.id }
    }
  });

  assert.ok(candidate, 'Candidate should exist');

  const review = await testDb.engineeringAnalysisReview.create({
    data: {
      candidateId: candidate.id,
      reviewerId: testUser.id,
      sequence: 1,
      decision: 'ACCEPT',
      comment: 'Looks correct'
    },
    include: {
      reviewer: { select: { id: true, name: true } }
    }
  });

  assert.equal(review.decision, 'ACCEPT');
  assert.equal(review.sequence, 1);
  assert.equal(review.reviewer.name, 'Test Engineer');
  assert.equal(review.comment, 'Looks correct');
  assert.ok(!review.correction, 'ACCEPT should not have correction');
});

test('6. Correct a candidate', async () => {
  const candidate = await testDb.engineeringAnalysisCandidate.findFirst({
    where: {
      analysisRun: { sksWorkspaceId: testWorkspace.id },
      candidateIndex: 1
    }
  });

  const correction = {
    normalizedParameterName: 'diameter',
    value: 14.5,
    unit: 'mm',
    pageNumber: 1,
    viewReference: 'DETAIL_A'
  };

  const review = await testDb.engineeringAnalysisReview.create({
    data: {
      candidateId: candidate.id,
      reviewerId: testUser.id,
      sequence: 1,
      decision: 'CORRECT',
      correction: JSON.stringify(correction),
      comment: 'Should be diameter, not width'
    }
  });

  assert.equal(review.decision, 'CORRECT');
  assert.ok(review.correction, 'CORRECT should have correction');
  
  const parsedCorrection = JSON.parse(review.correction);
  assert.equal(parsedCorrection.normalizedParameterName, 'diameter');
  assert.equal(parsedCorrection.value, 14.5);
});

test('7. Reject a candidate', async () => {
  const candidate = await testDb.engineeringAnalysisCandidate.findFirst({
    where: {
      analysisRun: { sksWorkspaceId: testWorkspace.id },
      candidateIndex: 0,
      reviews: { none: {} }
    }
  });

  // Create second run to get a fresh candidate
  const run = await testDb.engineeringAnalysisRun.create({
    data: {
      sksWorkspaceId: testWorkspace.id,
      initiatedById: testUser.id,
      pageNumber: 1,
      extractionMode: 'vector',
      extractionInput: JSON.stringify(mockExtractionInput),
      aiOutput: JSON.stringify(mockAnalysisOutput),
      candidates: {
        create: [{
          candidateIndex: 0,
          originalDimensionText: 'Invalid',
          normalizedParameterName: 'unknown',
          value: null,
          unit: null,
          pageNumber: 1,
          viewReference: null,
          viewReferenceSource: 'unresolved',
          location: JSON.stringify({}),
          source: 'vector',
          confidence: 0.3,
          explanation: 'Low confidence'
        }]
      }
    },
    include: { candidates: true }
  });

  const review = await testDb.engineeringAnalysisReview.create({
    data: {
      candidateId: run.candidates[0].id,
      reviewerId: testUser.id,
      sequence: 1,
      decision: 'REJECT',
      comment: 'Not a valid dimension'
    }
  });

  assert.equal(review.decision, 'REJECT');
  assert.ok(!review.correction, 'REJECT should not have correction');
  assert.equal(review.comment, 'Not a valid dimension');
});

test('8. Verify unauthorized roles cannot review', async () => {
  // Create INSPECTOR user (cannot review)
  const inspector = await testDb.user.create({
    data: {
      name: 'Test Inspector',
      email: 'inspector@test.com',
      passwordHash: 'test-hash',
      role: 'INSPECTOR'
    }
  });

  const candidate = await testDb.engineeringAnalysisCandidate.findFirst();

  // This test verifies the policy layer, not database constraints
  // In real API, canReviewEngineeringInterpretation() would return false
  const { canReviewEngineeringInterpretation } = require('../dist/services/sksEngineeringAnalysisPolicy');
  
  assert.equal(canReviewEngineeringInterpretation('INSPECTOR'), false);
  assert.equal(canReviewEngineeringInterpretation('ENGINEER'), true);
  assert.equal(canReviewEngineeringInterpretation('ADMIN'), true);
  assert.equal(canReviewEngineeringInterpretation('VIEWER'), false);
});

test('9. Verify review history persists', async () => {
  const candidate = await testDb.engineeringAnalysisCandidate.findFirst({
    where: {
      analysisRun: { sksWorkspaceId: testWorkspace.id },
      reviews: { some: { decision: 'ACCEPT' } }
    },
    include: {
      reviews: {
        orderBy: { sequence: 'desc' },
        include: { reviewer: { select: { id: true, name: true } } }
      }
    }
  });

  assert.ok(candidate, 'Candidate should exist');
  assert.ok(candidate.reviews.length > 0, 'Should have reviews');

  const latestReview = candidate.reviews[0];
  assert.equal(latestReview.decision, 'ACCEPT');
  assert.ok(latestReview.reviewer.name, 'Reviewer should be populated');
  assert.ok(latestReview.createdAt, 'Review should have timestamp');

  // Add another review (append-only)
  const secondReview = await testDb.engineeringAnalysisReview.create({
    data: {
      candidateId: candidate.id,
      reviewerId: testUser.id,
      sequence: 2,
      decision: 'CORRECT',
      correction: JSON.stringify({
        normalizedParameterName: 'diameter',
        value: 21.0,
        unit: 'mm',
        pageNumber: 1,
        viewReference: 'FRONT'
      }),
      comment: 'Actually needs correction'
    }
  });

  assert.equal(secondReview.sequence, 2);

  // Verify both reviews exist
  const updatedCandidate = await testDb.engineeringAnalysisCandidate.findUnique({
    where: { id: candidate.id },
    include: { reviews: { orderBy: { sequence: 'asc' } } }
  });

  assert.equal(updatedCandidate.reviews.length, 2);
  assert.equal(updatedCandidate.reviews[0].sequence, 1);
  assert.equal(updatedCandidate.reviews[1].sequence, 2);
});

test('10. Verify generic dimension-ballooning APIs remain compatible', async () => {
  // Verify existing tables and data are unaffected
  const session = await testDb.inspectionSession.findUnique({
    where: { id: testSession.id },
    include: {
      drawing: true,
      createdBy: true
    }
  });

  assert.ok(session, 'InspectionSession should still be accessible');
  assert.equal(session.partNumber, 'TEST-001');
  assert.equal(session.drawing.name, 'Test Drawing.pdf');
  assert.equal(session.createdBy.name, 'Test Engineer');

  // Verify generic workflow can still create balloons/measurements
  const balloon = await testDb.balloon.create({
    data: {
      inspectionSessionId: testSession.id,
      balloonNumber: 1,
      pageNumber: 1,
      x: 0.5,
      y: 0.5,
      width: 0.04,
      height: 0.04,
      createdById: testUser.id
    }
  });

  assert.ok(balloon.id, 'Balloon should be created');

  const measurement = await testDb.measurement.create({
    data: {
      balloonId: balloon.id,
      dimensionText: '20 ± 0.1',
      nominalValue: 20.0,
      upperTolerance: 0.1,
      lowerTolerance: 0.1,
      unit: 'mm',
      status: 'PENDING'
    }
  });

  assert.ok(measurement.id, 'Measurement should be created');
  assert.equal(measurement.nominalValue, 20.0);

  // Verify no conflicts between SKS and generic workflows
  const workspaceExists = await testDb.sksWorkspace.findUnique({
    where: { inspectionSessionId: testSession.id }
  });
  assert.ok(workspaceExists, 'SKS workspace should coexist with generic balloon/measurement');
});

test('Concurrency: Duplicate sequence numbers are prevented', async () => {
  const candidate = await testDb.engineeringAnalysisCandidate.findFirst({
    where: { candidateIndex: 0 }
  });

  // Create first review
  await testDb.engineeringAnalysisReview.create({
    data: {
      candidateId: candidate.id,
      reviewerId: testUser.id,
      sequence: 10,
      decision: 'ACCEPT'
    }
  });

  // Attempt to create duplicate sequence (should fail)
  await assert.rejects(
    async () => {
      await testDb.engineeringAnalysisReview.create({
        data: {
          candidateId: candidate.id,
          reviewerId: testUser.id,
          sequence: 10, // Duplicate
          decision: 'REJECT'
        }
      });
    },
    {
      name: 'PrismaClientKnownRequestError',
      code: 'P2002' // Unique constraint violation
    },
    'Duplicate sequence should be rejected by unique constraint'
  );
});

test('Foreign key constraints: Cannot delete workspace with runs', async () => {
  await assert.rejects(
    async () => {
      await testDb.sksWorkspace.delete({
        where: { id: testWorkspace.id }
      });
    },
    {
      name: 'PrismaClientKnownRequestError',
      code: 'P2003' // Foreign key constraint failed
    },
    'Cannot delete workspace with existing runs (ON DELETE RESTRICT)'
  );
});

test('Foreign key constraints: Cannot delete run with candidates', async () => {
  const run = await testDb.engineeringAnalysisRun.findFirst({
    where: { sksWorkspaceId: testWorkspace.id },
    include: { candidates: true }
  });

  if (run && run.candidates.length > 0) {
    await assert.rejects(
      async () => {
        await testDb.engineeringAnalysisRun.delete({
          where: { id: run.id }
        });
      },
      {
        name: 'PrismaClientKnownRequestError',
        code: 'P2003'
      },
      'Cannot delete run with existing candidates (ON DELETE RESTRICT)'
    );
  }
});

test('Unique constraint: Stable candidate identity enforced', async () => {
  const run = await testDb.engineeringAnalysisRun.findFirst();

  // Create candidate with index 100
  await testDb.engineeringAnalysisCandidate.create({
    data: {
      analysisRunId: run.id,
      candidateIndex: 100,
      originalDimensionText: 'Test',
      normalizedParameterName: 'diameter',
      value: 10,
      unit: 'mm',
      pageNumber: 1,
      location: JSON.stringify({}),
      source: 'test',
      confidence: 0.9,
      explanation: 'Test candidate'
    }
  });

  // Attempt to create duplicate (same run, same index)
  await assert.rejects(
    async () => {
      await testDb.engineeringAnalysisCandidate.create({
        data: {
          analysisRunId: run.id,
          candidateIndex: 100, // Duplicate
          originalDimensionText: 'Test 2',
          normalizedParameterName: 'diameter',
          value: 20,
          unit: 'mm',
          pageNumber: 1,
          location: JSON.stringify({}),
          source: 'test',
          confidence: 0.8,
          explanation: 'Test candidate 2'
        }
      });
    },
    {
      name: 'PrismaClientKnownRequestError',
      code: 'P2002'
    },
    'Unique (analysisRunId, candidateIndex) constraint should be enforced'
  );
});
