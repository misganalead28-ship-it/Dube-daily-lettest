# Security Specification — ዱቤ ዴሊ · Dube Daily

## 1. Data Invariants
1. **Default-Deny Catch-All**: Every path outside explicit collection match blocks is denied (`allow read, write: if false`).
2. **Verified Authentication**: All reads and writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Admin Authority**: Master admin is `Misganalead28@gmail.com` (verified email only) or a UID present in `/admins/{uid}`.
4. **PII Isolation**:
   - `/customers/{customerId}` can only be read (`get`/`list`) by admins or the customer matching `resource.data.email`.
   - `/merchants/{merchantId}` and `/couriers/{courierId}` can only be read by admins or the matching verified email; admins manage creation, limits, repayments, and cash remittances.
5. **Identity Integrity**:
   - Only admins can create/modify/delete customer, merchant, or courier registrations, credit limits, and PINs.
   - Customers can only create purchase codes and delivery orders for their own `cid`/`customerEmail`.
   - Customers can only confirm/reject their own pending transactions (`pending` -> `confirmed`/`rejected`) and priced orders (`priced` -> `confirmed`/`cancelled`).
   - Merchants can only price/decline orders assigned to their `mid`/`merchantEmail` (`requested` -> `priced`/`declined`) and confirm handover (`accepted` -> `pickedup`).
   - Couriers can only accept confirmed orders (`confirmed` -> `accepted`) and complete delivery (`pickedup` -> `delivered`).
6. **Temporal Integrity**: `createdAt` is immutable and must equal `request.time` on `create`. `updatedAt` must equal `request.time` on `create` and `update`.
7. **Strict Validation**: All writes validate required keys, forbid unknown shadow fields (`hasOnly`), validate exact types, numeric ranges, enum values, and string `.size()` bounds.

## 2. The "Dirty Dozen" Malicious Payloads
1. **Unauthenticated read of `/customers`**: Fails master auth gate -> `PERMISSION_DENIED`.
2. **Spoofed admin email with `email_verified: false`**: Fails `email_verified == true` -> `PERMISSION_DENIED`.
3. **Shadow field injection on customer creation (`isAdmin: true`)**: Fails `hasOnly(...)` -> `PERMISSION_DENIED`.
4. **Non-admin customer trying to raise their own `limit` from 5000 to 500000**: Fails `isAdmin()` / `affectedKeys().hasOnly(...)` -> `PERMISSION_DENIED`.
5. **Non-admin reading another customer's PII via `get` or unfiltered `list`**: Fails `resource.data.email == authEmail()` -> `PERMISSION_DENIED`.
6. **Malformed document ID containing junk/1.5KB chars**: Fails `isValidId(id)` -> `PERMISSION_DENIED`.
7. **Forged client timestamp (`createdAt: 2020-01-01`)**: Fails `incoming().createdAt == request.time` -> `PERMISSION_DENIED`.
8. **State shortcutting on Order (`requested` -> `delivered`)**: Fails action transition check -> `PERMISSION_DENIED`.
9. **Updating a terminal Order (`delivered` -> `cancelled`) by non-admin**: Fails terminal lock -> `PERMISSION_DENIED`.
10. **Value poisoning (`amount: -500` or 2MB `items` string)**: Fails `amount >= 0` / `items.size() <= 500` -> `PERMISSION_DENIED`.
11. **Non-admin creating an admin record in `/admins/{uid}`**: Fails `isAdmin()` -> `PERMISSION_DENIED`.
12. **Self-assigning `remit: true` by a courier**: Fails `isAdmin()` for remittance action -> `PERMISSION_DENIED`.

## 3. Test Plan Matrix
All 12 payloads are verified against `firestore.rules` boolean gates via ESLint (`@firebase/eslint-plugin-security-rules`) and documented test cases in `firestore.rules.test.ts`.
