const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  canAccessSksSession,
  canCreateSksWorkspace,
  canRegisterSksSession
} = require('../dist/services/sksWorkspaceAccess');

const session = {
  createdById: 'owner-id',
  collaborators: [{ userId: 'collaborator-id' }]
};

test('INSPECTOR, ENGINEER, and ADMIN may create SKS workspaces; VIEWER is read-only', () => {
  assert.equal(canCreateSksWorkspace('INSPECTOR'), true);
  assert.equal(canCreateSksWorkspace('ENGINEER'), true);
  assert.equal(canCreateSksWorkspace('ADMIN'), true);
  assert.equal(canCreateSksWorkspace('VIEWER'), false);
});

test('session access is limited to owner, collaborator, or ADMIN', () => {
  assert.equal(
    canAccessSksSession({ id: 'owner-id', role: 'INSPECTOR' }, session),
    true
  );
  assert.equal(
    canAccessSksSession({ id: 'collaborator-id', role: 'VIEWER' }, session),
    true
  );
  assert.equal(
    canAccessSksSession({ id: 'admin-id', role: 'ADMIN' }, session),
    true
  );
  assert.equal(
    canAccessSksSession({ id: 'outsider-id', role: 'ENGINEER' }, session),
    false
  );
});

test('existing-session registration requires both an eligible role and session access', () => {
  assert.equal(
    canRegisterSksSession({ id: 'owner-id', role: 'INSPECTOR' }, session),
    true
  );
  assert.equal(
    canRegisterSksSession({ id: 'collaborator-id', role: 'ENGINEER' }, session),
    true
  );
  assert.equal(
    canRegisterSksSession({ id: 'owner-id', role: 'VIEWER' }, session),
    false
  );
  assert.equal(
    canRegisterSksSession({ id: 'outsider-id', role: 'ADMIN' }, session),
    true
  );
});
