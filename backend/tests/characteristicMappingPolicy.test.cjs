const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  parseCharacteristicSourceInput,
  parseCharacteristicInput,
  parseCharacteristicUpdateInput,
  parseCharacteristicMappingInput,
  parseMappingReviewInput,
  canCreateCharacteristic,
  canUpdateCharacteristic,
  canDeleteCharacteristic,
  canCreateMapping,
  canUpdateMapping,
  canDeleteMapping,
  canReviewMapping,
  canViewCharacteristics,
  validateMappingTypeMatchesCharacteristics,
  determineMappingType,
  determineNewMappingStatus
} = require('../dist/services/characteristicMappingPolicy');

const UUID_1 = '11111111-1111-4111-8111-111111111111';
const UUID_2 = '22222222-2222-4222-8222-222222222222';

test('parseCharacteristicSourceInput validates source types and documentName', () => {
  assert.deepEqual(
    parseCharacteristicSourceInput({
      sourceType: 'NOMENCLATURE',
      documentName: '  Nomenclature Rev A  ',
      revision: ' Rev A '
    }),
    {
      sourceType: 'NOMENCLATURE',
      documentName: 'Nomenclature Rev A',
      documentPath: null,
      revision: 'Rev A'
    }
  );
  assert.equal(
    parseCharacteristicSourceInput({ sourceType: 'INVALID', documentName: 'Doc' }),
    null
  );
  assert.equal(
    parseCharacteristicSourceInput({ sourceType: 'LIR', documentName: '   ' }),
    null
  );
});

test('parseCharacteristicInput and parseCharacteristicUpdateInput validate fields', () => {
  const created = parseCharacteristicInput({
    sourceId: UUID_1,
    sourceType: 'LIR',
    characteristicNumber: ' 12 ',
    description: ' Total Length ',
    specification: ' 70±0.6 ',
    unit: ' mm ',
    pageReference: 1,
    locationReference: ' Section A ',
    drawingCandidateId: UUID_2
  });
  assert.equal(created.characteristicNumber, '12');
  assert.equal(created.description, 'Total Length');
  assert.equal(created.drawingCandidateId, UUID_2);

  assert.equal(
    parseCharacteristicInput({
      sourceId: 'not-a-uuid',
      sourceType: 'LIR',
      description: 'Valid'
    }),
    null
  );

  assert.deepEqual(
    parseCharacteristicUpdateInput({
      description: ' Updated ',
      pageReference: 2,
      locationReference: ' Detail B '
    }),
    {
      description: 'Updated',
      pageReference: 2,
      locationReference: 'Detail B'
    }
  );
  assert.equal(parseCharacteristicUpdateInput({ description: '   ' }), null);
  assert.equal(parseCharacteristicUpdateInput({ pageReference: 0 }), null);
});

test('parseCharacteristicMappingInput prevents self-mapping and enforces UUIDs', () => {
  assert.equal(
    parseCharacteristicMappingInput({
      fromCharacteristicId: UUID_1,
      toCharacteristicId: UUID_1,
      mappingType: 'DRAWING_TO_NOMENCLATURE'
    }),
    null
  );

  const valid = parseCharacteristicMappingInput({
    fromCharacteristicId: UUID_1,
    toCharacteristicId: UUID_2,
    mappingType: 'DRAWING_TO_NOMENCLATURE',
    explanation: ' Matched diameter '
  });
  assert.equal(valid.status, 'UNCONFIRMED');
  assert.equal(valid.explanation, 'Matched diameter');
});

test('parseMappingReviewInput enforces decision and length bounds', () => {
  assert.equal(parseMappingReviewInput({ decision: 'APPROVE' }), null);
  assert.equal(
    parseMappingReviewInput({ decision: 'CONFIRM', comment: 'x'.repeat(2001) }),
    null
  );
  assert.deepEqual(
    parseMappingReviewInput({
      decision: 'REJECT',
      correction: ' Map to #4 ',
      comment: ' Wrong spec '
    }),
    {
      decision: 'REJECT',
      correction: 'Map to #4',
      comment: 'Wrong spec'
    }
  );
});

test('role permissions enforce INSPECTOR vs ENGINEER vs ADMIN vs VIEWER rules', () => {
  assert.equal(canViewCharacteristics('VIEWER'), true);
  assert.equal(canCreateCharacteristic('VIEWER'), false);
  assert.equal(canCreateCharacteristic('INSPECTOR'), true);
  assert.equal(canCreateMapping('VIEWER'), false);
  assert.equal(canCreateMapping('INSPECTOR'), true);

  assert.equal(canUpdateCharacteristic('INSPECTOR', false), false);
  assert.equal(canUpdateCharacteristic('INSPECTOR', true), true);
  assert.equal(canUpdateCharacteristic('ENGINEER', false), true);

  assert.equal(canUpdateMapping('INSPECTOR'), false);
  assert.equal(canUpdateMapping('ENGINEER'), true);

  assert.equal(canReviewMapping('INSPECTOR'), false);
  assert.equal(canReviewMapping('VIEWER'), false);
  assert.equal(canReviewMapping('ENGINEER'), true);
  assert.equal(canReviewMapping('ADMIN'), true);

  assert.equal(canDeleteCharacteristic('INSPECTOR', true), true);
  assert.equal(canDeleteCharacteristic('INSPECTOR', false), false);
  assert.equal(canDeleteCharacteristic('ADMIN', false), true);

  assert.equal(canDeleteMapping('INSPECTOR', true, 'UNCONFIRMED'), true);
  assert.equal(canDeleteMapping('INSPECTOR', true, 'CONFIRMED'), false);
  assert.equal(canDeleteMapping('ENGINEER', false, 'UNCONFIRMED'), false);
  assert.equal(canDeleteMapping('ADMIN', false, 'CONFIRMED'), true);
});

test('mapping type validation and status transitions work deterministically', () => {
  assert.equal(
    validateMappingTypeMatchesCharacteristics(
      'DRAWING_TO_NOMENCLATURE',
      'DRAWING',
      'NOMENCLATURE'
    ),
    true
  );
  assert.equal(
    validateMappingTypeMatchesCharacteristics(
      'DRAWING_TO_NOMENCLATURE',
      'DRAWING',
      'LIR'
    ),
    false
  );
  assert.equal(determineMappingType('NOMENCLATURE', 'LIR'), 'NOMENCLATURE_TO_LIR');
  assert.equal(determineMappingType('LIR', 'LIR'), null);

  assert.equal(determineNewMappingStatus('UNCONFIRMED', 'CONFIRM'), 'CONFIRMED');
  assert.equal(determineNewMappingStatus('SUGGESTED', 'REJECT'), 'REJECTED');
  assert.equal(
    determineNewMappingStatus('UNCONFIRMED', 'REQUEST_CLARIFICATION'),
    'UNCONFIRMED'
  );
});
