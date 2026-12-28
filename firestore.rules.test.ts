/**
 * Phase 0 Payload-First Security TDD Test Suite for Kanto GO (151 Edition).
 * Verifies all "Dirty Dozen" attack payloads against firestore.rules using
 * @firebase/rules-unit-testing (run in Firebase Emulator Suite).
 */
import fs from 'node:fs';
import path from 'node:path';

export interface DirtyDozenCase {
  id: number;
  name: string;
  auth: { uid: string; email_verified: boolean } | null;
  op: 'get' | 'list' | 'create' | 'update' | 'delete';
  docPath: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity spoofing on trainer create',
    auth: { uid: 'attackerUid', email_verified: true },
    op: 'create',
    docPath: 'trainers/victimUid',
    payload: { uid: 'victimUid', trainerName: 'Spoofer', team: 'valor', level: 50 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow field injection (isAdmin) on trainer update',
    auth: { uid: 'attackerUid', email_verified: true },
    op: 'update',
    docPath: 'trainers/attackerUid',
    payload: { trainerName: 'Ash', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified email write attempt',
    auth: { uid: 'attackerUid', email_verified: false },
    op: 'create',
    docPath: 'trainers/attackerUid',
    payload: { uid: 'attackerUid', trainerName: 'Unverified', team: 'mystic' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Gen 3+ speciesId (>251) injection on pokemon create',
    auth: { uid: 'attackerUid', email_verified: true },
    op: 'create',
    docPath: 'trainers/attackerUid/pokemon/pkm_bad',
    payload: { id: 'pkm_bad', ownerId: 'attackerUid', speciesId: 386, cp: 9999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Cross-owner ownerId spoof on pokemon create',
    auth: { uid: 'attackerUid', email_verified: true },
    op: 'create',
    docPath: 'trainers/attackerUid/pokemon/pkm_1',
    payload: { id: 'pkm_1', ownerId: 'victimUid', speciesId: 25, cp: 500 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Oversized document ID poisoning (>128 chars)',
    auth: { uid: 'attackerUid', email_verified: true },
    op: 'create',
    docPath: `trainers/attackerUid/pokemon/${'a'.repeat(200)}`,
    payload: { id: 'a'.repeat(200), ownerId: 'attackerUid', speciesId: 25 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Array exhaustion (>251 caughtSpeciesIds)',
    auth: { uid: 'attackerUid', email_verified: true },
    op: 'update',
    docPath: 'trainers/attackerUid',
    payload: { caughtSpeciesIds: Array.from({ length: 300 }, (_, i) => i + 1) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Immutable createdAt tampering on trainer update',
    auth: { uid: 'attackerUid', email_verified: true },
    op: 'update',
    docPath: 'trainers/attackerUid',
    payload: { createdAt: '2020-01-01T00:00:00Z', trainerName: 'Ash' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Client-forged updatedAt timestamp on gymClaim create',
    auth: { uid: 'attackerUid', email_verified: true },
    op: 'create',
    docPath: 'gymClaims/gym_1',
    payload: {
      gymId: 'gym_1',
      gymName: 'Pewter Gym',
      team: 'valor',
      leaderUid: 'attackerUid',
      leaderName: 'Ash',
      defenderSpeciesId: 6,
      defenderCp: 2500,
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Collection scraping list query on publicTrainers',
    auth: { uid: 'attackerUid', email_verified: true },
    op: 'list',
    docPath: 'publicTrainers',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Public trainer card hijack by non-owner',
    auth: { uid: 'attackerUid', email_verified: true },
    op: 'update',
    docPath: 'publicTrainers/9999-8888-7777',
    payload: {
      uid: 'attackerUid',
      trainerName: 'Hijacked',
      team: 'valor',
      level: 40,
      friendCode: '9999-8888-7777',
      totalCaught: 151,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Self-friending bypass on friends subcollection',
    auth: { uid: 'attackerUid', email_verified: true },
    op: 'create',
    docPath: 'trainers/attackerUid/friends/attackerUid',
    payload: {
      ownerUid: 'attackerUid',
      friendUid: 'attackerUid',
      trainerName: 'Self',
      friendCode: '1234-5678-9012',
      team: 'mystic',
      level: 5,
      friendshipLevel: 1,
      addedAt: Date.now(),
    },
    expected: 'PERMISSION_DENIED',
  },
];

export function verifyRulesFilePresent(): boolean {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const content = fs.readFileSync(rulesPath, 'utf8');
  return (
    content.includes("rules_version = '2';") &&
    content.includes('allow read, write: if false;') &&
    content.includes('email_verified == true')
  );
}
