/**
 * Security Rules Unit Test Blueprint for noetic.visual Firestore.
 * Run with @firebase/rules-unit-testing against the Firestore emulator.
 */
export const DIRTY_DOZEN_CASES = [
  {
    id: 1,
    name: 'Unauthenticated session enumeration (list /sessions)',
    operation: 'list',
    path: '/sessions',
    auth: null,
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 2,
    name: 'Unauthenticated session creation',
    operation: 'create',
    path: '/sessions/fake-123',
    auth: null,
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 3,
    name: 'Client read of admin private config (PII & GAS URL)',
    operation: 'get',
    path: '/sessions/session-demo/private/config',
    auth: null,
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 4,
    name: 'Spoofed admin email with email_verified = false',
    operation: 'list',
    path: '/sessions',
    auth: { uid: 'spoof-1', email: 'koncoarek1212@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 5,
    name: 'Self-assigned admin role creation',
    operation: 'create',
    path: '/admins/user-1',
    auth: { uid: 'user-1', email: 'attacker@example.com', email_verified: true },
    payload: { email: 'attacker@example.com', role: 'admin' },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 6,
    name: 'Shadow field injection on session submit',
    operation: 'update',
    path: '/sessions/session-demo',
    auth: null,
    payload: { status: 'submitted', isVerified: true },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 7,
    name: 'Client modifies session title',
    operation: 'update',
    path: '/sessions/session-demo',
    auth: null,
    payload: { title: 'Hacked Gallery' },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 8,
    name: 'Client modifies photo in locked session',
    operation: 'update',
    path: '/sessions/session-locked/photos/p1',
    auth: null,
    payload: { selected: true },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 9,
    name: 'Client deletes photo document',
    operation: 'delete',
    path: '/sessions/session-demo/photos/p1',
    auth: null,
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 10,
    name: 'Oversized revision note (> 1000 chars)',
    operation: 'update',
    path: '/sessions/session-demo/photos/p1',
    auth: null,
    payload: { clientNote: 'x'.repeat(1001) },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 11,
    name: 'Type poisoning on photo selected flag',
    operation: 'update',
    path: '/sessions/session-demo/photos/p1',
    auth: null,
    payload: { selected: 'true' },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 12,
    name: 'Invalid document ID containing illegal characters',
    operation: 'update',
    path: '/sessions/session-demo/photos/bad$id',
    auth: null,
    payload: { selected: true },
    expected: 'PERMISSION_DENIED'
  }
] as const;
