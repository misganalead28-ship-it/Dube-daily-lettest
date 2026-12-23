/**
 * Dube Daily Firestore Security Rules Verification Matrix
 * Run with @firebase/rules-unit-testing against the Firebase Firestore emulator
 * when validating security rules locally.
 */

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated read of /customers', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Spoofed admin email with email_verified: false', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Shadow field injection (isAdmin: true) on customer create', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Non-admin customer raising own credit limit', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Non-admin reading another customer PII via get/list', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Malformed doc ID with invalid characters or >128 chars', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Forged client createdAt timestamp', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'State shortcutting Order from requested -> delivered', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Non-admin mutating terminal delivered Order', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Value poisoning (negative amount or >500 char items)', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Non-admin creating /admins/{uid}', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Courier self-setting remit: true', expected: 'PERMISSION_DENIED' },
] as const;
