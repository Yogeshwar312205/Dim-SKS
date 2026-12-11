const assert = require('node:assert/strict');
const { test, before, after } = require('node:test');
const fs = require('fs');
const path = require('path');
const http = require('http');
const { execSync } = require('child_process');
const jwt = require('jsonwebtoken');

const TEST_DB_PATH = path.join(__dirname, '..', 'prisma', 'test-phase3c-integration.db');
process.env.DATABASE_URL = `file:${TEST_DB_PATH}`;
process.env.JWT_SECRET = process.env.JWT_SECRET || 'dim_sks_super_secret_jwt_key_2026';

const { PrismaClient } = require('@prisma/client');
const app = require('../dist/app').default;
const { config } = require('../dist/config');

const prisma = new PrismaClient({
  datasources: {
    db: { url: `file:${TEST_DB_PATH}` }
  }
});

let server;
let baseUrl;
let generatedReportFiles = [];

const users = {};
let drawing;
let sessionA;
let workspaceA;
let sessionB;
let workspaceB;
let candidateA1;
let candidateB1;

function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, name: user.name, role: user.role },
    config.jwtSecret,
    { expiresIn: '1h' }
  );
}

async function apiRequest(method, urlPath, token, body) {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {})
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await res.json()
    : await res.arrayBuffer();
  return { status: res.status, data, headers: res.headers };
}

before(async () => {
  if (fs.existsSync(TEST_DB_PATH)) {
    fs.unlinkSync(TEST_DB_PATH);
  }

  execSync('npx prisma db push --skip-generate', {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, DATABASE_URL: `file:${TEST_DB_PATH}` },
    stdio: 'pipe'
  });

  users.admin = await prisma.user.create({
    data: { name: 'Admin User', email: 'admin-3c@test.com', passwordHash: 'x', role: 'ADMIN' }
  });
  users.engineer = await prisma.user.create({
    data: { name: 'Engineer A', email: 'eng-a@test.com', passwordHash: 'x', role: 'ENGINEER' }
  });
  users.inspector = await prisma.user.create({
    data: { name: 'Inspector A', email: 'insp-a@test.com', passwordHash: 'x', role: 'INSPECTOR' }
  });
  users.viewer = await prisma.user.create({
    data: { name: 'Viewer A', email: 'view-a@test.com', passwordHash: 'x', role: 'VIEWER' }
  });
  users.outsider = await prisma.user.create({
    data: { name: 'Outsider Eng', email: 'outsider@test.com', passwordHash: 'x', role: 'ENGINEER' }
  });

  drawing = await prisma.drawing.create({
    data: {
      name: 'SKS-075-271.pdf',
      filePath: 'uploads/test.pdf',
      revision: 'Rev A',
      pageCount: 1,
      uploadedById: users.admin.id
    }
  });

  sessionA = await prisma.inspectionSession.create({
    data: {
      drawingId: drawing.id,
      name: 'Session A',
      partNumber: 'SKS-075-271',
      partName: 'Special Bolt',
      revision: 'Rev A',
      batchNumber: 'B-001',
      status: 'IN_PROGRESS',
      createdById: users.inspector.id
    }
  });

  await prisma.inspectionCollaborator.createMany({
    data: [
      { inspectionSessionId: sessionA.id, userId: users.engineer.id },
      { inspectionSessionId: sessionA.id, userId: users.viewer.id }
    ]
  });

  workspaceA = await prisma.sksWorkspace.create({
    data: {
      inspectionSessionId: sessionA.id,
      registeredById: users.inspector.id,
      registrationSource: 'TEST'
    }
  });

  const runA = await prisma.engineeringAnalysisRun.create({
    data: {
      sksWorkspaceId: workspaceA.id,
      initiatedById: users.inspector.id,
      pageNumber: 1,
      extractionMode: 'vector',
      extractionInput: '{}',
      aiOutput: '{}'
    }
  });
  candidateA1 = await prisma.engineeringAnalysisCandidate.create({
    data: {
      analysisRunId: runA.id,
      candidateIndex: 0,
      originalDimensionText: '70 ± 0.6',
      normalizedParameterName: 'overall_length',
      value: 70,
      unit: 'mm',
      pageNumber: 1,
      viewReference: 'FRONT',
      location: '{"bbox":{"x0":0.1,"y0":0.2}}',
      source: 'vector',
      confidence: 0.96,
      explanation: 'Overall bolt length'
    }
  });

  // Separate workspace B for cross-workspace isolation tests
  sessionB = await prisma.inspectionSession.create({
    data: {
      drawingId: drawing.id,
      name: 'Session B',
      partNumber: 'OTHER-002',
      partName: 'Other Part',
      revision: 'Rev A',
      batchNumber: 'B-002',
      status: 'IN_PROGRESS',
      createdById: users.outsider.id
    }
  });
  workspaceB = await prisma.sksWorkspace.create({
    data: {
      inspectionSessionId: sessionB.id,
      registeredById: users.outsider.id,
      registrationSource: 'TEST'
    }
  });
  const runB = await prisma.engineeringAnalysisRun.create({
    data: {
      sksWorkspaceId: workspaceB.id,
      initiatedById: users.outsider.id,
      pageNumber: 1,
      extractionMode: 'vector',
      extractionInput: '{}',
      aiOutput: '{}'
    }
  });
  candidateB1 = await prisma.engineeringAnalysisCandidate.create({
    data: {
      analysisRunId: runB.id,
      candidateIndex: 0,
      originalDimensionText: '12.0',
      normalizedParameterName: 'diameter',
      value: 12,
      unit: 'mm',
      pageNumber: 1,
      location: '{}',
      source: 'vector',
      confidence: 0.9,
      explanation: 'Other workspace candidate'
    }
  });

  await new Promise((resolve) => {
    server = http.createServer(app).listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await prisma.$disconnect();
  
  // Allow Windows file handles to release
  await new Promise((resolve) => setTimeout(resolve, 100));
  
  for (const filePath of generatedReportFiles) {
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        if (err.code !== 'EBUSY') throw err;
        // Windows file lock - ignore
      }
    }
  }
  if (fs.existsSync(TEST_DB_PATH)) {
    try {
      fs.unlinkSync(TEST_DB_PATH);
    } catch (err) {
      if (err.code !== 'EBUSY') throw err;
      // Windows file lock - ignore
    }
  }
});

test('Security: registration rejects arbitrary privileged roles and defaults to INSPECTOR', async () => {
  const blockedAdmin = await apiRequest('POST', '/api/auth/register', null, {
    name: 'Attacker',
    email: 'attacker@test.com',
    password: 'password123',
    role: 'ADMIN'
  });
  assert.equal(blockedAdmin.status, 403);

  const blockedEngineer = await apiRequest('POST', '/api/auth/register', null, {
    name: 'Attacker 2',
    email: 'attacker2@test.com',
    password: 'password123',
    role: 'ENGINEER'
  });
  assert.equal(blockedEngineer.status, 403);

  const valid = await apiRequest('POST', '/api/auth/register', null, {
    name: 'New Inspector',
    email: 'new-insp@test.com',
    password: 'password123'
  });
  assert.equal(valid.status, 201);
  assert.equal(valid.data.user.role, 'INSPECTOR');
});

test('Security: cross-workspace isolation for Phase 3C, History, and Reports', async () => {
  const outsiderToken = signToken(users.outsider);
  const viewerToken = signToken(users.viewer);
  const inspectorToken = signToken(users.inspector);
  const adminToken = signToken(users.admin);

  // Outsider blocked from Workspace A Phase 3C, History, and Reports
  assert.equal(
    (await apiRequest('GET', `/api/sks/workspaces/${workspaceA.id}/sources`, outsiderToken)).status,
    403
  );
  assert.equal(
    (await apiRequest('GET', `/api/sks/workspaces/${workspaceA.id}/characteristics`, outsiderToken)).status,
    403
  );
  assert.equal(
    (await apiRequest('GET', `/api/sks/workspaces/${workspaceA.id}/mappings`, outsiderToken)).status,
    403
  );
  assert.equal(
    (await apiRequest('GET', `/api/sks/history/session/${sessionA.id}`, outsiderToken)).status,
    403
  );
  assert.equal(
    (await apiRequest('GET', `/api/sks/history/workspace/${workspaceA.id}`, outsiderToken)).status,
    403
  );
  assert.equal(
    (await apiRequest('GET', `/api/reports/session/${sessionA.id}`, outsiderToken)).status,
    403
  );
  assert.equal(
    (await apiRequest('POST', '/api/reports/excel', outsiderToken, { inspectionSessionId: sessionA.id })).status,
    403
  );

  // Generic Excel report generation works for owner, download blocked for outsider, allowed for viewer/admin
  const genRes = await apiRequest('POST', '/api/reports/excel', inspectorToken, {
    inspectionSessionId: sessionA.id
  });
  assert.equal(genRes.status, 200);
  if (genRes.data.report?.filePath) generatedReportFiles.push(genRes.data.report.filePath);

  const reportId = genRes.data.report.id;
  assert.equal(
    (await apiRequest('GET', `/api/reports/download/${reportId}`, outsiderToken)).status,
    403
  );
  assert.equal(
    (await apiRequest('GET', `/api/reports/download/${reportId}`, viewerToken)).status,
    200
  );
  assert.equal(
    (await apiRequest('GET', `/api/reports/download/${reportId}`, adminToken)).status,
    200
  );

  // Viewer cannot generate reports or view outsider session
  assert.equal(
    (await apiRequest('POST', '/api/reports/excel', viewerToken, { inspectionSessionId: sessionA.id })).status,
    403
  );
  assert.equal(
    (await apiRequest('GET', `/api/sks/history/session/${sessionA.id}`, viewerToken)).status,
    200
  );
});

test('Phase 3C: full source, candidate import, 1:many & many:1 mapping, review history, and safe deletion', async () => {
  const inspectorToken = signToken(users.inspector);
  const engineerToken = signToken(users.engineer);
  const viewerToken = signToken(users.viewer);
  const adminToken = signToken(users.admin);

  // 1. Create sources
  const drawSrc = await apiRequest(
    'POST',
    `/api/sks/workspaces/${workspaceA.id}/sources`,
    inspectorToken,
    { sourceType: 'DRAWING', documentName: 'SKS-075-271.pdf', revision: 'Rev A' }
  );
  assert.equal(drawSrc.status, 201);

  const nomSrc = await apiRequest(
    'POST',
    `/api/sks/workspaces/${workspaceA.id}/sources`,
    inspectorToken,
    { sourceType: 'NOMENCLATURE', documentName: 'Part Nomenclature', revision: 'Rev A' }
  );
  assert.equal(nomSrc.status, 201);

  const lirSrc = await apiRequest(
    'POST',
    `/api/sks/workspaces/${workspaceA.id}/sources`,
    inspectorToken,
    { sourceType: 'LIR', documentName: 'LIR Sheet', revision: 'Rev A' }
  );
  assert.equal(lirSrc.status, 201);

  // 2. Reject mismatched source type & cross-workspace candidate link
  const mismatch = await apiRequest(
    'POST',
    `/api/sks/workspaces/${workspaceA.id}/characteristics`,
    inspectorToken,
    {
      sourceId: nomSrc.data.source.id,
      sourceType: 'LIR',
      description: 'Mismatched'
    }
  );
  assert.equal(mismatch.status, 400);

  const crossCandidate = await apiRequest(
    'POST',
    `/api/sks/workspaces/${workspaceA.id}/characteristics`,
    inspectorToken,
    {
      sourceId: drawSrc.data.source.id,
      sourceType: 'DRAWING',
      description: 'Cross workspace leak attempt',
      drawingCandidateId: candidateB1.id
    }
  );
  assert.equal(crossCandidate.status, 404);

  // 3. Import candidate A1 into DRAWING characteristic & test duplicate 409
  const drawChar = await apiRequest(
    'POST',
    `/api/sks/workspaces/${workspaceA.id}/characteristics`,
    inspectorToken,
    {
      sourceId: drawSrc.data.source.id,
      sourceType: 'DRAWING',
      characteristicNumber: 'D-1',
      description: 'overall length (70 ± 0.6)',
      specification: '70 ± 0.6',
      unit: 'mm',
      pageReference: 1,
      locationReference: 'FRONT',
      drawingCandidateId: candidateA1.id
    }
  );
  assert.equal(drawChar.status, 201);

  const dupCandidate = await apiRequest(
    'POST',
    `/api/sks/workspaces/${workspaceA.id}/characteristics`,
    inspectorToken,
    {
      sourceId: drawSrc.data.source.id,
      sourceType: 'DRAWING',
      description: 'Duplicate import',
      drawingCandidateId: candidateA1.id
    }
  );
  assert.equal(dupCandidate.status, 409);

  // 4. Create Nomenclature (x2) and LIR (x1) characteristics; VIEWER blocked
  assert.equal(
    (
      await apiRequest('POST', `/api/sks/workspaces/${workspaceA.id}/characteristics`, viewerToken, {
        sourceId: nomSrc.data.source.id,
        sourceType: 'NOMENCLATURE',
        description: 'Blocked'
      })
    ).status,
    403
  );

  const nom1 = await apiRequest(
    'POST',
    `/api/sks/workspaces/${workspaceA.id}/characteristics`,
    inspectorToken,
    {
      sourceId: nomSrc.data.source.id,
      sourceType: 'NOMENCLATURE',
      characteristicNumber: '1',
      description: 'Total Bolt Length',
      specification: '70 ± 0.6',
      unit: 'mm',
      pageReference: 1
    }
  );
  const nom2 = await apiRequest(
    'POST',
    `/api/sks/workspaces/${workspaceA.id}/characteristics`,
    inspectorToken,
    {
      sourceId: nomSrc.data.source.id,
      sourceType: 'NOMENCLATURE',
      characteristicNumber: '2',
      description: 'Shank + Dog Point Length',
      specification: '70 ref',
      unit: 'mm',
      pageReference: 1
    }
  );
  const lir1 = await apiRequest(
    'POST',
    `/api/sks/workspaces/${workspaceA.id}/characteristics`,
    inspectorToken,
    {
      sourceId: lirSrc.data.source.id,
      sourceType: 'LIR',
      characteristicNumber: 'L-1',
      description: 'Overall Length Check',
      specification: '70 ± 0.6',
      unit: 'mm',
      pageReference: 1
    }
  );
  assert.equal(nom1.status, 201);
  assert.equal(nom2.status, 201);
  assert.equal(lir1.status, 201);

  // Verify expanded drawingCandidate returned in listCharacteristics
  const listChars = await apiRequest(
    'GET',
    `/api/sks/workspaces/${workspaceA.id}/characteristics?sourceType=DRAWING`,
    viewerToken
  );
  assert.equal(listChars.status, 200);
  assert.equal(listChars.data.characteristics[0].drawingCandidate.normalizedParameterName, 'overall_length');

  // Edit characteristic (pageReference + description)
  const updatedNom2 = await apiRequest(
    'PUT',
    `/api/sks/workspaces/${workspaceA.id}/characteristics/${nom2.data.characteristic.id}`,
    engineerToken,
    { pageReference: 2, locationReference: 'Table 1' }
  );
  assert.equal(updatedNom2.status, 200);
  assert.equal(updatedNom2.data.characteristic.pageReference, 2);

  // 5. Create 1-to-many (DRAWING -> 2 NOMENCLATURE) and many-to-1 (2 NOMENCLATURE -> 1 LIR)
  const mapDN1 = await apiRequest(
    'POST',
    `/api/sks/workspaces/${workspaceA.id}/mappings`,
    inspectorToken,
    {
      fromCharacteristicId: drawChar.data.characteristic.id,
      toCharacteristicId: nom1.data.characteristic.id,
      mappingType: 'DRAWING_TO_NOMENCLATURE',
      explanation: 'Primary length match'
    }
  );
  const mapDN2 = await apiRequest(
    'POST',
    `/api/sks/workspaces/${workspaceA.id}/mappings`,
    inspectorToken,
    {
      fromCharacteristicId: drawChar.data.characteristic.id,
      toCharacteristicId: nom2.data.characteristic.id,
      mappingType: 'DRAWING_TO_NOMENCLATURE',
      explanation: 'Secondary 1-to-many relation'
    }
  );
  const mapNL1 = await apiRequest(
    'POST',
    `/api/sks/workspaces/${workspaceA.id}/mappings`,
    inspectorToken,
    {
      fromCharacteristicId: nom1.data.characteristic.id,
      toCharacteristicId: lir1.data.characteristic.id,
      mappingType: 'NOMENCLATURE_TO_LIR'
    }
  );
  assert.equal(mapDN1.status, 201);
  assert.equal(mapDN2.status, 201);
  assert.equal(mapNL1.status, 201);

  // Duplicate, self-mapping, and type mismatch rejected
  assert.equal(
    (
      await apiRequest('POST', `/api/sks/workspaces/${workspaceA.id}/mappings`, inspectorToken, {
        fromCharacteristicId: drawChar.data.characteristic.id,
        toCharacteristicId: nom1.data.characteristic.id,
        mappingType: 'DRAWING_TO_NOMENCLATURE'
      })
    ).status,
    409
  );
  assert.equal(
    (
      await apiRequest('POST', `/api/sks/workspaces/${workspaceA.id}/mappings`, inspectorToken, {
        fromCharacteristicId: drawChar.data.characteristic.id,
        toCharacteristicId: drawChar.data.characteristic.id,
        mappingType: 'DRAWING_TO_NOMENCLATURE'
      })
    ).status,
    400
  );
  assert.equal(
    (
      await apiRequest('POST', `/api/sks/workspaces/${workspaceA.id}/mappings`, inspectorToken, {
        fromCharacteristicId: nom2.data.characteristic.id,
        toCharacteristicId: lir1.data.characteristic.id,
        mappingType: 'DRAWING_TO_LIR'
      })
    ).status,
    400
  );

  // 6. Review authorization & append-only history
  assert.equal(
    (
      await apiRequest(
        'POST',
        `/api/sks/workspaces/${workspaceA.id}/mappings/${mapDN1.data.mapping.id}/reviews`,
        inspectorToken,
        { decision: 'CONFIRM' }
      )
    ).status,
    403
  );

  const clarify = await apiRequest(
    'POST',
    `/api/sks/workspaces/${workspaceA.id}/mappings/${mapDN1.data.mapping.id}/reviews`,
    engineerToken,
    { decision: 'REQUEST_CLARIFICATION', comment: 'Verify tolerance unit' }
  );
  assert.equal(clarify.status, 201);
  assert.equal(clarify.data.review.sequence, 1);
  assert.equal(clarify.data.mapping.status, 'UNCONFIRMED');
  assert.ok(clarify.data.mapping.fromCharacteristic);

  const confirm = await apiRequest(
    'POST',
    `/api/sks/workspaces/${workspaceA.id}/mappings/${mapDN1.data.mapping.id}/reviews`,
    engineerToken,
    { decision: 'CONFIRM', comment: 'Verified against drawing' }
  );
  assert.equal(confirm.status, 201);
  assert.equal(confirm.data.review.sequence, 2);
  assert.equal(confirm.data.mapping.status, 'CONFIRMED');

  const reviewsList = await apiRequest(
    'GET',
    `/api/sks/workspaces/${workspaceA.id}/mappings/${mapDN1.data.mapping.id}/reviews`,
    viewerToken
  );
  assert.equal(reviewsList.status, 200);
  assert.equal(reviewsList.data.reviews.length, 2);

  // 7. Safe deletion rules
  // Inspector cannot delete characteristic that has mappings (409)
  assert.equal(
    (
      await apiRequest(
        'DELETE',
        `/api/sks/workspaces/${workspaceA.id}/characteristics/${nom1.data.characteristic.id}`,
        inspectorToken
      )
    ).status,
    409
  );
  // Inspector cannot delete CONFIRMED mapping (403), CAN delete UNCONFIRMED mapping
  assert.equal(
    (
      await apiRequest(
        'DELETE',
        `/api/sks/workspaces/${workspaceA.id}/mappings/${mapDN1.data.mapping.id}`,
        inspectorToken
      )
    ).status,
    403
  );
  assert.equal(
    (
      await apiRequest(
        'DELETE',
        `/api/sks/workspaces/${workspaceA.id}/mappings/${mapDN2.data.mapping.id}`,
        inspectorToken
      )
    ).status,
    200
  );
  // ADMIN can delete CONFIRMED mapping
  assert.equal(
    (
      await apiRequest(
        'DELETE',
        `/api/sks/workspaces/${workspaceA.id}/mappings/${mapDN1.data.mapping.id}`,
        adminToken
      )
    ).status,
    200
  );

  // 8. History includes Phase 3C events
  const hist = await apiRequest('GET', `/api/sks/history/session/${sessionA.id}`, engineerToken);
  assert.equal(hist.status, 200);
  assert.ok(hist.data.history.some((e) => e.phase === 'CHARACTERISTIC_SOURCE_ADDED'));
  assert.ok(hist.data.history.some((e) => e.phase === 'CHARACTERISTIC_MAPPING_CREATED'));
  assert.ok(hist.data.history.some((e) => e.phase === 'MAPPING_REVIEWED'));
});
