# Security Summary

This audit reviewed and hardened the BEN-MAT SERVICES full-stack web application across the Express API server, React client modules, and Firestore security rules while preserving every existing feature, layout, and user workflow.

- **Authentication & API Authorization**: Payment checkout (`/api/payments/create-checkout`), live payment capture verification (`/api/payments/capture-verify`), and authenticated notification emails (`quote_sent`, `payment_receipt`) now require a valid `Authorization: Bearer <idToken>` verified against Firebase Identity Toolkit with email verification enforced. Payment receipts also verify that the recipient email matches the authenticated caller's verified email.
- **Email Dispatch & Input Sanitization**: Eliminated arbitrary open-relay usage on `/api/notifications/dispatch` by enforcing a strict `eventType` allowlist (`request_submitted`, `contact_submitted`, `quote_sent`, `payment_receipt`), validating email format, stripping CR/LF characters from email headers, and HTML-escaping dynamic values inside HTML email templates.
- **Safe Media & Link Rendering**: Added centralized URL scheme validation (`isSafeHttpUrl`, `isSafeMediaUrl`, `isValidEmail` in `src/utils/urlSafety.ts`) across all user-facing and admin-facing links/images (`BrandMark`, `PublicPages`, `ClientPortal`, `AdminPortal`, `PaymentModal`) and mirrored the same `https?://` and `data:image/(png|jpeg|jpg|webp|gif);base64,...` restrictions in `firestore.rules`.
- **Payment Integrity & Numerical Bounds**: Bounded payment `amountUsd` (`> 0` and `<= 250000`) and `exchangeRate` (`100` to `100000`) server-side, verified PayPal capture currency (`USD`) and captured amount tolerance (`<= 0.01 USD`) before confirmation, updated `PaymentModal` to use a two-step PayPal approval link without `window.open` or premature capture, and sanitized numeric inputs (`NaN` / negative / deposit percentage `10–100%`) across `AdminPortal` forms.
- **Role Synchronization & Error Handling**: Added `refreshAuthProfile()` in `AppContext` so verifying an email immediately refreshes `users/{uid}` and `staffRoles/{uid}` state without requiring a full page reload, and wrapped async Firestore operations across `AuthPage`, `ClientPortal`, and `AdminPortal` in explicit `try/catch` handlers with structured `logFirestoreError` logging and user-visible error banners.
- **Memory & Rate-Limit Controls**: Bounded in-memory OTP and rate-limit stores in `server.ts` so stale entries are pruned when store sizes exceed thresholds, and added a strict JSON `404` handler for unmatched `/api/*` routes.

## PoC Verification

1. **Unauthenticated Payment & Sensitive Dispatch Rejection**:
   - Calling `POST /api/payments/create-checkout` or `POST /api/payments/capture-verify` without a valid Firebase Bearer token returns HTTP `401` (`Authorization Bearer token required`).
   - Calling `POST /api/notifications/dispatch` with `eventType: "quote_sent"` or `"payment_receipt"` without authentication returns HTTP `401`, and omitting or passing an unknown `eventType` returns HTTP `400`.
2. **Webhook Signature Verification**:
   - Calling `POST /api/payments/webhook` without a matching HMAC-SHA256 `x-benmat-signature` when `WEBHOOK_SIGNING_SECRET` is configured returns HTTP `401`.
3. **OTP Verification & Rate Limiting**:
   - Sending an invalid email to `POST /api/auth/send-verification-code` returns HTTP `400`.
   - Submitting a valid email produces a 6-digit challenge (returned via `previewCode` only in non-production sandbox mode when SMTP is unconfigured); submitting a wrong code to `POST /api/auth/verify-code` returns HTTP `400`, and submitting the matching code returns HTTP `200` `{ verified: true }`.
4. **URL & Media Scheme Guarding**:
   - Unsafe schemes (`javascript:`, `data:text/html`) are blocked by `isSafeHttpUrl` / `isSafeMediaUrl` on client rendering, rejected in `AdminPortal` inputs prior to save, and rejected by `firestore.rules` (`isValidOptionalHttpUrl` / `isValidOptionalMediaUrl`), verified cleanly with `npx eslint firestore.rules`.
5. **TypeScript, Build & Static Verification**:
   - Strict TypeScript type-checking (`npx tsc --noEmit --noUnusedLocals --noUnusedParameters`), Vite production bundling (`compile_applet`), project linting (`lint_applet`), and Firestore rules linting (`npx eslint firestore.rules`) all pass with zero errors.
