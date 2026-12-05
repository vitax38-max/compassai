/**
 * Firestore Security Rules Test Specification (Dirty Dozen Vectors)
 * Intended for verification against @firebase/rules-unit-testing when emulator is active.
 */

export const DIRTY_DOZEN_VECTORS = [
  { name: 'Unauthenticated read', path: 'projects/proj_1', op: 'get', auth: null, expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user read', path: 'projects/proj_1', op: 'get', auth: { uid: 'userB', email_verified: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Spoofed ownerId on create', path: 'chats/chat_1', op: 'create', auth: { uid: 'attacker', email_verified: true }, payload: { ownerId: 'victim' }, expected: 'PERMISSION_DENIED' },
  { name: 'Ghost field shadow write', path: 'projects/proj_1', op: 'create', auth: { uid: 'userA', email_verified: true }, payload: { ownerId: 'userA', isAdmin: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Unverified email bypass', path: 'users/userA', op: 'create', auth: { uid: 'userA', email_verified: false }, expected: 'PERMISSION_DENIED' },
  { name: 'Blanket list scraping', path: 'projects', op: 'list', auth: { uid: 'userB', email_verified: true }, expected: 'PERMISSION_DENIED' },
  { name: 'ID poisoning', path: `projects/${'x'.repeat(130)}`, op: 'create', auth: { uid: 'userA', email_verified: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Type poisoning on update', path: 'projects/proj_1', op: 'update', auth: { uid: 'userA', email_verified: true }, payload: { fileCount: 'invalid' }, expected: 'PERMISSION_DENIED' },
  { name: 'Immutable ownerId mutation', path: 'projects/proj_1', op: 'update', auth: { uid: 'userA', email_verified: true }, payload: { ownerId: 'userB' }, expected: 'PERMISSION_DENIED' },
  { name: 'Client-forged timestamp', path: 'codeSnippets/snip_1', op: 'create', auth: { uid: 'userA', email_verified: true }, payload: { createdAt: '2020-01-01T00:00:00Z' }, expected: 'PERMISSION_DENIED' },
  { name: 'Orphaned subcollection write', path: 'projects/missing_proj/files/file_1', op: 'create', auth: { uid: 'userA', email_verified: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user subcollection write', path: 'chats/userA_chat/messages/msg_1', op: 'create', auth: { uid: 'userB', email_verified: true }, expected: 'PERMISSION_DENIED' },
];
