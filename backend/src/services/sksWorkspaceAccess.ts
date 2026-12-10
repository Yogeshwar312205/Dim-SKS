export interface SksWorkspaceActor {
  id: string;
  role: string;
}

export interface SksSessionAccess {
  createdById: string;
  collaborators: Array<{ userId: string }>;
}

const SKS_CREATION_ROLES = new Set(['INSPECTOR', 'ENGINEER', 'ADMIN']);

export function canCreateSksWorkspace(role: string): boolean {
  return SKS_CREATION_ROLES.has(role);
}

export function canAccessSksSession(
  actor: SksWorkspaceActor,
  session: SksSessionAccess
): boolean {
  return (
    actor.role === 'ADMIN' ||
    session.createdById === actor.id ||
    session.collaborators.some((collaborator) => collaborator.userId === actor.id)
  );
}

export function canRegisterSksSession(
  actor: SksWorkspaceActor,
  session: SksSessionAccess
): boolean {
  return (
    canCreateSksWorkspace(actor.role) &&
    canAccessSksSession(actor, session)
  );
}
