# BEN-MAT SERVICES — Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **Default-Deny Catch-All**: Every path not explicitly matched is denied for both read and write.
2. **Email Spoofing Guard**: Any email-based authorization or bootstrapped admin check (`moiseomari1008@gmail.com`) requires `request.auth.token.email_verified == true`.
3. **Self-Role Escalation Prevention**: Users creating `/users/{userId}` can only set `role == 'client'` and can never modify `role` on update. Authoritative team roles reside in `/staffRoles/{userId}`, writable only by verified admins.
4. **Confidential Internal Pricing**: `/internalPricing/{itemId}` is readable and writable exclusively by verified administrators. Neither clients nor visitors nor coordinators can query or inspect it.
5. **Coordinator Financial Isolation**: Coordinators (`role == 'coordinator'`) can manage requests, missions, visits, evidences, expenses (submission), and reports, but are strictly denied read/write access to `/payments/{paymentId}`, `/subscriptions/{subscriptionId}`, `/internalPricing/{itemId}`, and `/publicSettings` bank settings mutations.
6. **Kinshasa Contact Financial Isolation**: `/users/{userId}/kinshasaContacts/{contactId}` strictly enforces `canViewPayments == false`.
7. **Strict Client PII Isolation**: `allow list` on `/requests`, `/quotes`, `/missions`, `/payments`, `/subscriptions`, and `/notifications` enforces `resource.data.clientUid == request.auth.uid || resource.data.clientEmail == request.auth.token.email` for clients—never blanket `isSignedIn()`.
8. **Temporal & Immutable Integrity**: All `createdAt` and `updatedAt` timestamps must equal `request.time`. `auditLogs` are strictly append-only (no update/delete).

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: User with `email: "moiseomari1008@gmail.com"`, `email_verified: false` reading `/internalPricing/s1`.
2. **Client Self-Promotion**: Authenticated client creating `/users/{uid}` with `role: "admin"`.
3. **Shadow Field Injection on User Update**: Client updating `/users/{uid}` with `{ displayName: "Test", role: "admin" }`.
4. **Coordinator Accessing Payments**: Coordinator reading `/payments/pay_1` or listing `/payments`.
5. **Client Reading Another Client's Mission**: Client A querying `/missions/mission_of_client_B`.
6. **Client Reading Internal Pricing**: Authenticated client reading `/internalPricing` or `/internalPricing/s1`.
7. **Client Forging Confirmed Payment**: Client creating `/payments/p1` with `status: "confirmed"`.
8. **Client Modifying Mission Financial Totals**: Client updating `/missions/m1` to set `balancePaid: true`.
9. **ID Poisoning Attack**: Writing to `/requests/<200-char-invalid-id!@#>` with oversized or invalid ID characters.
10. **Audit Log Tampering**: Even an Admin attempting to `update` or `delete` `/auditLogs/log_1`.
11. **Backdated Timestamp Spoofing**: Submitting `/requests/req_1` with `createdAt: "2020-01-01T00:00:00Z"` instead of server `request.time`.
12. **Fake Verified Testimonial Without Consent**: Client creating `/reviews/rev_1` with `approvedByAdmin: true`.
