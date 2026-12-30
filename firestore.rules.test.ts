/**
 * Security Rules Verification Spec for Lion Chat Firestore Collections
 * Covers all 12 adversarial Dirty Dozen payloads expecting PERMISSION_DENIED.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; token: { email: string; email_verified: boolean } } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  { id: 1, name: 'Unauthenticated user PII read', operation: 'get', path: '/users/uid123', auth: null, expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unauthenticated room create', operation: 'create', path: '/rooms/100001', auth: null, payload: { id: 100001, name: 'Test' }, expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Cross-user PII read', operation: 'get', path: '/users/otherUid', auth: { uid: 'uid123', token: { email: 'user@gmail.com', email_verified: true } }, expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Users collection list scraping', operation: 'list', path: '/users', auth: { uid: 'uid123', token: { email: 'user@gmail.com', email_verified: true } }, expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Unverified admin email spoof on banners', operation: 'create', path: '/banners/banner_1', auth: { uid: 'uid123', token: { email: 'belalpc27@gmail.com', email_verified: false } }, payload: { id: 'banner_1', image: 'https://example.com/b.jpg', isPublic: true }, expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Non-admin write to app_config/theme', operation: 'update', path: '/app_config/theme', auth: { uid: 'uid123', token: { email: 'user@gmail.com', email_verified: true } }, payload: { key: 'theme', theme: 'gold', isPublic: true }, expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Room ownerUid spoofing on create', operation: 'create', path: '/rooms/100001', auth: { uid: 'uid123', token: { email: 'user@gmail.com', email_verified: true } }, payload: { id: 100001, ownerUid: 'victimUid', isPublic: true }, expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Shadow privilege field injection on user', operation: 'create', path: '/users/uid123', auth: { uid: 'uid123', token: { email: 'user@gmail.com', email_verified: true } }, payload: { uid: 'uid123', role: 'owner', isAdmin: true }, expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Cross-owner room takeover', operation: 'update', path: '/rooms/100001', auth: { uid: 'attackerUid', token: { email: 'user@gmail.com', email_verified: true } }, payload: { name: 'Hacked Room' }, expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Oversized room name value poisoning', operation: 'create', path: '/rooms/100001', auth: { uid: 'uid123', token: { email: 'user@gmail.com', email_verified: true } }, payload: { id: 100001, name: 'x'.repeat(81), ownerUid: 'uid123', isPublic: true }, expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Non-author tampering with moment text during like update', operation: 'update', path: '/moments/mom_1', auth: { uid: 'otherUid', token: { email: 'user@gmail.com', email_verified: true } }, payload: { text: 'tampered', likes: [1001] }, expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Forged createdAt timestamp on room create', operation: 'create', path: '/rooms/100001', auth: { uid: 'uid123', token: { email: 'user@gmail.com', email_verified: true } }, payload: { id: 100001, ownerUid: 'uid123', createdAt: '2020-01-01T00:00:00Z' }, expected: 'PERMISSION_DENIED' },
];
