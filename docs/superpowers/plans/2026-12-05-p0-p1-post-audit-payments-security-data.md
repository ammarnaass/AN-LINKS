# P0/P1 Post-Audit Commerce, Refunds, Webhooks, Cron & Security Remediation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate the remaining financial, webhook, cron, booking, affiliate, analytics, CSRF, and rate-limiting blockers uncovered in the post-remediation EGM audit on `main` (`5c01695`).

**Architecture:** Enforce transaction-scoped server guards (`enforceSameOrigin`, `enforceRateLimitAsync`, `pg_advisory_xact_lock`), resolve real charge/payment IDs for live PSP refunds, scope recurring webhooks and cron ownership unambiguously, and align server analytics/affiliate ledgers across multi-currency checkouts.

**Tech Stack:** Next.js 15 App Router, TypeScript, Prisma ORM (PostgreSQL), Vitest, Zod, AES-256-GCM / HMAC-SHA256 (`node:crypto`).

**Spec:** [`egm_comprehensive_audit_v2.md`](file:///home/ammar/.gemini/antigravity/brain/cb88b226-9a51-4538-a1bd-ae0b983c2ab3/egm_comprehensive_audit_v2.md)

## Global Constraints

- Every `.ts` and `.tsx` file created or edited across `src/` MUST stay $\le 250$ lines (`wc -l`).
- `npx prisma validate`, `npx tsc --noEmit`, `npm run lint -- --quiet`, and `npm run test:unit` (offline, zero dependency on `db.prisma.io:5432`) MUST pass after every task.
- All UI edits must use logical Tailwind classes (`ps-`, `pe-`, `ms-`, `me-`, `start-`, `end-`, `text-start`, `text-end`) and work cleanly in both `dir="rtl"` and `dir="ltr"`.
- Zero simulated production success paths (`SARIE-TX-*`, fake NFC carrier links, TikTok/X Auto-DM, or unpersisted enrollment tokens).

## Review Focus

1. **Refund provider ID mismatch:** Refunding a Stripe Checkout Session (`cs_...`) or Moyasar Invoice (`inv_...`) order/invoice resolves the underlying `payment_intent` / `payment.id` rather than sending `cs_...` or `inv_...` to `/v1/refunds` or `/v1/payments/{id}/refund`.
2. **Duplicate cron & un-renewed tokens:** Running `/api/cron/dispatch-webhooks` and `/api/cron/marketing-automations` in the same minute never sends duplicate drip or abandoned-cart emails, and renewing a `CourseEnrollment` returns a `?token=` that passes `verifyAndLoadCoursePortal`.
3. **Cross-currency payout & minor-unit parity:** Moyasar webhooks arriving as `mada` / `apple_pay` / `stc_pay` divide minor units by `100`, and non-SAR platform affiliate commissions normalize to `SAR` in `payout-balance.helper.ts`.
4. **Booking capture concurrency:** Paying for an already-expired slot when a second user booked it fails cleanly instead of double-booking, and a valid live confirmation triggers Google Calendar sync.
5. **CSRF & coupon brute-force resistance:** Cross-site `POST`/`PATCH`/`DELETE` requests to creator settings/payouts/domains/vault endpoints return `403`, and rapid unauthenticated calls to `/api/subscriptions/validate-coupon` return `429`.

---

### Task 1: Fix Stripe/Moyasar Refund Provider IDs, Minor-Unit Scaling & Recurring Webhook Scoping

**Files:**
- Modify: `src/features/payments/services/psp-refund.service.ts:1-64`
- Modify: `src/features/payments/services/psp-webhook-parsers.service.ts:54-68,133-142`
- Modify: `src/app/api/payments/webhook/[gateway]/route.ts:50-67`
- Modify: `src/features/courses/server/recurring-webhook.service.ts:24-91`
- Modify: `src/features/admin/server/financials/invoices.service.ts:74-140`
- Test: `tests/unit/psp-refund-and-webhook-scoping.test.ts`

**Interfaces:**
- Produces: `resolveRefundTargetId(gatewayCode, providerTxId, secretKey)` in `src/features/payments/services/psp-refund.service.ts`; tightened `handleRecurringSubscriptionWebhook(event, dbClient)` requiring `providerSubscriptionId` match or explicit `productId` metadata instead of unscoped email fallback.

- [ ] **Step 1: Write failing unit tests**
  - Test that `refundLivePspPayment` with `gatewayCode: "stripe"` and `providerTxId: "cs_test_123"` first resolves `payment_intent` via `GET https://api.stripe.com/v1/checkout/sessions/cs_test_123` and submits `payment_intent=pi_...` to `/v1/refunds`.
  - Test that `refundLivePspPayment` with `gatewayCode: "mada"` / `"moyasar"` and `providerTxId: "inv_123"` resolves the paid `payment.id` via Moyasar invoice fetch before posting `/v1/payments/{id}/refund`.
  - Test that `extractWebhookAmountCurrency` divides minor units by `100` for `"moyasar"`, `"mada"`, `"apple_pay"`, and `"stc_pay"`, and reads top-level `payload.invoice_id` alongside `payload.data.invoice_id`.
  - Test that `/api/payments/webhook/[gateway]` only calls `handleRecurringSubscriptionWebhook` when an active `FinancialInvoice` is not the target, and `handleRecurringSubscriptionWebhook` rejects events lacking `subscriptionId` match or explicit `productId`.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/psp-refund-and-webhook-scoping.test.ts`
  Expected: FAIL (`Stripe refund` receives `cs_test_123`, `mada` returns `100x` amount, `handleRecurringSubscriptionWebhook` matches blindly by email).

- [ ] **Step 3: Implement PSP ID resolution, `MOYASAR_GATEWAYS` scaling & recurring scoping**
  - In `psp-refund.service.ts`, extract `resolveStripePaymentIntentId` (`cs_` -> session lookup) and `resolveMoyasarPaymentId` (`inv_` -> invoice payments lookup).
  - In `psp-webhook-parsers.service.ts`, share `MOYASAR_GATEWAYS` constant (`"moyasar"`, `"mada"`, `"apple_pay"`, `"stc_pay"`) for `/ 100` minor-unit conversion and read `payload.invoice_id` cleanly.
  - In `payments/webhook/[gateway]/route.ts` and `recurring-webhook.service.ts`, remove `OR: [{ buyerEmail }]` blind matching; require `providerSubscriptionId` or `{ buyerEmail, productId }` metadata match, and capture resolved `payment_intent` / `payment.id` into `gatewayTxId` when webhook payloads provide it.

- [ ] **Step 4: Run verification tests**
  Run: `npx vitest run tests/unit/psp-refund-and-webhook-scoping.test.ts tests/unit/psp-refund.test.ts tests/unit/live-capture-integrity.test.ts && npx tsc --noEmit`
  Expected: PASS (`0` failures, `0` TS errors, all files `<= 250` lines).

- [ ] **Step 5: Commit**
  ```bash
  git add src/features/payments/ src/features/courses/server/recurring-webhook.service.ts src/features/admin/server/financials/invoices.service.ts src/app/api/payments/webhook/ tests/unit/psp-refund-and-webhook-scoping.test.ts
  git commit -m "fix(payments,webhooks): resolve real PSP refund IDs, fix Moyasar brand scaling, and scope recurring webhooks"
  ```

---

### Task 2: Store Order & Booking Refunds, Ledger Debits & Order Bump Settlement Integrity

**Files:**
- Create: `src/features/orders/server/order-refund.service.ts`
- Modify: `src/features/appointments/server/booking-lifecycle.service.ts:146-182`
- Modify: `src/features/appointments/server/bookings.service.ts:92-139`
- Modify: `src/app/api/bio/[username]/checkout/route.ts:110-165`
- Modify: `src/features/products/server/order-bump.service.ts:75-135`
- Modify: `src/features/payments/services/payment-capture.service.ts:135-190`
- Test: `tests/unit/order-refund-and-bump-settlement.test.ts`

**Interfaces:**
- Consumes: `refundLivePspPayment` from `@/features/payments/services/psp-refund.service`.
- Produces: `refundDigitalOrderByCreatorOrAdmin(params)` returning `{ ok, refundedAmount, error? }` with atomic status guard (`PAID -> REFUNDED`), live PSP refund call, `CreatorLedgerEntry` (`REFUND` debit), and bump rollback protection.

- [ ] **Step 1: Write failing tests**
  - Test `refundDigitalOrderByCreatorOrAdmin` refunds live non-sandbox orders via `refundLivePspPayment`, marks parent + child `DigitalOrder` rows `REFUNDED`, and writes a negative/debit `REFUND` `CreatorLedgerEntry` idempotently.
  - Test `cancelBookingAtomic` triggers PSP refund / ledger `REFUND` debit when cancelling an already-`CONFIRMED` paid booking (`!isSandbox`).
  - Test `createChildBumpOrderTx` skips `salesCount` increment when `isSandbox === true`, deducts `gatewayFeePercentage` proportionally, and parent settlement passes `totalPayableAmount` instead of unit price alone.
  - Test `payment-capture.service.ts` marks parent order `PAID` even if an optional child bump fails late stock check (refunding/flagging only the unavailable bump instead of throwing `409` for the entire paid transaction).

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/order-refund-and-bump-settlement.test.ts`
  Expected: FAIL (`order-refund.service.ts` missing; sandbox bump increments `salesCount`).

- [ ] **Step 3: Implement order/booking refund service & fix bump fee/sandbox/stock capture**
  - Create `src/features/orders/server/order-refund.service.ts` (`<= 180` lines) handling live PSP refund + `CreatorLedgerEntry` `REFUND` debit + idempotent guard.
  - Wire refund/debit into `cancelBookingAtomic` / creator booking cancellation, fix `createChildBumpOrderTx` sandbox/fee math and `bio/[username]/checkout/route.ts` total settlement, and isolate bump stock exhaustion in `payment-capture.service.ts` so the paid parent order is never rolled back.

- [ ] **Step 4: Run verification tests**
  Run: `npx vitest run tests/unit/order-refund-and-bump-settlement.test.ts tests/unit/phase14-e2e-commerce-flow.test.ts tests/integration/order-bump.test.ts` (note: keep unit test purely mocked; run unit suite + `npx tsc --noEmit`).
  Expected: Unit tests PASS, `0` TS errors, all touched files `<= 250` lines.

- [ ] **Step 5: Commit**
  ```bash
  git add src/features/orders/ src/features/appointments/server/ src/features/products/server/ src/features/payments/services/ src/app/api/bio/\[username\]/checkout/route.ts tests/unit/order-refund-and-bump-settlement.test.ts
  git commit -m "fix(commerce,refunds): add order/booking refund ledger debits and fix bump settlement/sandbox accounting"
  ```

---

### Task 3: Fix Course Renewal Token, Booking Advisory Lock + GCal Sync, Affiliate Currency & Prisma Schema

**Files:**
- Modify: `prisma/schema.prisma` (`AffiliateCommissionLog.currency`, FKs on `DigitalOrder.creatorId`, `CreatorSubscriber.creatorId`, `NewsletterBroadcast.creatorId`, indexes on `FinancialInvoice`, `WebhookOutbox`, `PayoutRequest`)
- Modify: `src/features/courses/server/course-enrollment.service.ts:9-62`
- Modify: `src/features/appointments/server/booking-capture.service.ts:15-125`
- Modify: `src/features/settings/server/payout-balance.helper.ts:50-165`
- Modify: `src/features/affiliate/server/affiliate.service.ts:50-140`
- Modify: `src/app/api/bio/[username]/appointments/book/route.ts`
- Modify: `src/app/api/admin/payouts/route.ts:127-149`
- Test: `tests/unit/enrollment-booking-affiliate-parity.test.ts`, `tests/unit/db-schema.test.ts`

**Interfaces:**
- Produces: consistent `provisionCourseEnrollment` token lifecycle (preserving old access without returning stale mismatch tokens, or rotating token hash cleanly on explicit re-issue/returning `tokenPreserved` + non-broken link); transactional `pg_advisory_xact_lock` + slot overlap verification + `triggerCalendarSyncAsync` inside `confirmPendingBookingAtomic`; multi-currency SAR normalization in `payout-balance.helper.ts`.

- [ ] **Step 1: Write failing tests**
  - Test `provisionCourseEnrollment` renewal: returned `rawToken` hashes to the stored DB `accessTokenHash` (passing `verifyAndLoadCoursePortal`!).
  - Test `confirmPendingBookingAtomic` acquires `pg_advisory_xact_lock`, rejects expired/conflicted slots cleanly (`SLOT_NO_LONGER_AVAILABLE`), and schedules `triggerCalendarSyncAsync` via `runInBackground`.
  - Test `payout-balance.helper.ts` normalizes non-SAR `AffiliateCommissionLog` rows (e.g. `10 USD -> 37.51 SAR`) into SAR instead of adding `10` raw 1:1.
  - Test `db-schema.test.ts` verifies `AffiliateCommissionLog.currency`, `FinancialInvoice([status, createdAt])`, `WebhookOutbox([status, lockedUntil])`, `PayoutRequest([status, requestedAt])`, and `creator` cascade relations on `DigitalOrder`, `CreatorSubscriber`, `NewsletterBroadcast`.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/enrollment-booking-affiliate-parity.test.ts tests/unit/db-schema.test.ts`
  Expected: FAIL on unpersisted renewal token, missing lock/GCal sync, 1:1 USD->SAR bug, and schema assertions.

- [ ] **Step 3: Implement schema & service fixes**
  - Update `prisma/schema.prisma`, run `npx prisma validate && npx prisma generate`.
  - Fix `provisionCourseEnrollment` to rotate `accessTokenHash` cleanly (or omit stale token URL and issue fresh verifiable token on renewal), harden `confirmPendingBookingAtomic` with advisory lock + conflict check + `triggerCalendarSyncAsync`, store `currency` on `AffiliateCommissionLog`, normalize to SAR in `payout-balance.helper.ts`, wire `anlinks_ref` attribution into `/api/bio/[username]/appointments/book`, and mark `AffiliateConversion.status = "PAID_OUT"` in `/api/admin/payouts`.

- [ ] **Step 4: Run verification**
  Run: `npx prisma validate && npx prisma generate && npx tsc --noEmit && npx vitest run tests/unit/enrollment-booking-affiliate-parity.test.ts tests/unit/db-schema.test.ts tests/unit/booking-capture.test.ts tests/unit/courses-lms.test.ts`
  Expected: PASS (`0` errors, all files `<= 250` lines).

- [ ] **Step 5: Commit**
  ```bash
  git add prisma/schema.prisma src/features/courses/ src/features/appointments/ src/features/settings/server/ src/features/affiliate/ src/app/api/bio/\[username\]/appointments/book/route.ts src/app/api/admin/payouts/route.ts tests/unit/enrollment-booking-affiliate-parity.test.ts tests/unit/db-schema.test.ts
  git commit -m "fix(courses,bookings,affiliate,db): fix renewal tokens, booking lock/GCal sync, affiliate currency, and schema FKs/indexes"
  ```

---

### Task 4: Eliminate Duplicate Cron Emails, Broadcast Cursor Loss & Missing Deadline Guards

**Files:**
- Modify: `src/app/api/cron/dispatch-webhooks/route.ts:1-74`
- Modify: `src/app/api/cron/marketing-automations/route.ts:1-46`
- Create: `src/shared/lib/cron-auth.ts`
- Modify: `src/features/newsletter/server/email-drip.service.ts:45-135`
- Modify: `src/features/products/server/checkout-recovery.service.ts:45-75`
- Modify: `src/app/api/settings/newsletter/broadcast/route.ts:65-185`
- Test: `tests/unit/email-drip-and-cron.test.ts`, `tests/unit/cron-dedup-and-broadcast.test.ts`

**Interfaces:**
- Produces: shared `authorizeCronRequest(req)` in `src/shared/lib/cron-auth.ts`; atomic pre-send claim guards preventing duplicate drip/recovery sends across overlapping invocations.

- [ ] **Step 1: Write failing tests**
  - Test `/api/cron/dispatch-webhooks` handles ONLY outbox, escrow, and expired bookings (no `processPendingDripSequences` or `processAllCreatorsAbandonedRecovery`), while `/api/cron/marketing-automations` owns drip, recovery, and memberships with `safeRun` isolation.
  - Test `processPendingDripSequences` and `processAbandonedCheckoutsRecovery` claim the `EmailDripDispatchLog` / `recoverySentAt` lock atomically **before** invoking `sendTransactionalEmail` (and roll back / mark failed cleanly on send failure without re-sending concurrently).
  - Test `broadcast/route.ts` paginates subscribers from DB (`take: batchSize`) via cursor instead of loading all subscribers into memory, and stops cursor advancement before any failed recipient.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/email-drip-and-cron.test.ts tests/unit/cron-dedup-and-broadcast.test.ts`
  Expected: FAIL (duplicate cron invocations, post-send log insertion).

- [ ] **Step 3: Implement shared cron auth, deduplicated cron ownership & atomic pre-send claims**
  - Extract `authorizeCronRequest` into `src/shared/lib/cron-auth.ts`.
  - Remove drip/recovery calls from `dispatch-webhooks/route.ts`; wrap `marketing-automations/route.ts` steps in `safeRun` returning HTTP `207` on partial errors.
  - Add atomic pre-send claiming (`create` / `updateMany` where `recoverySentAt: null`) and an `8000ms` serverless time budget check inside `email-drip.service.ts`, `checkout-recovery.service.ts`, and cursor pagination in `broadcast/route.ts`.

- [ ] **Step 4: Run verification**
  Run: `npx tsc --noEmit && npx vitest run tests/unit/email-drip-and-cron.test.ts tests/unit/cron-dedup-and-broadcast.test.ts tests/unit/webhook-outbox-and-signature.test.ts`
  Expected: PASS (`0` errors, all files `<= 250` lines).

- [ ] **Step 5: Commit**
  ```bash
  git add src/shared/lib/cron-auth.ts src/app/api/cron/ src/features/newsletter/ src/features/products/server/checkout-recovery.service.ts src/app/api/settings/newsletter/broadcast/route.ts tests/unit/email-drip-and-cron.test.ts tests/unit/cron-dedup-and-broadcast.test.ts
  git commit -m "fix(cron,newsletter): deduplicate marketing cron jobs and add atomic pre-send claims/pagination"
  ```

---

### Task 5: Close Remaining Payout/NFC Stubs & Fix Creator/Admin Analytics Accuracy

**Files:**
- Modify: `src/app/api/admin/payouts/route.ts:83-105`
- Modify: `src/features/settings/server/payout-gateway.service.ts:38-90`
- Modify: `src/features/nfc-card/server/nfc-fulfillment.helper.ts:65-80`
- Modify: `src/app/api/nfc-card/orders/route.ts:104-115`
- Modify: `src/features/payments/services/nfc-capture.helper.ts:65-88`
- Modify: `src/features/analytics/services/analytics-breakdown.service.ts:95-145`
- Modify: `src/features/analytics/services/revenue-analytics.service.ts:35-65`
- Modify: `src/features/admin/server/admin-analytics.service.ts:60-163`
- Modify: `src/features/admin/server/admin-users.service.ts:20-55`
- Test: `tests/unit/payout-nfc-analytics-hardening.test.ts`

**Interfaces:**
- Produces: production-gated `AUTO_PAYOUT` in `payout-gateway.service.ts`; SQL/date-bucketed `admin-analytics.service.ts` excluding `isSandbox: true` and normalizing yearly/lifetime MRR; full-dataset aggregated `analytics-breakdown.service.ts` + `status === "pro"` filtering in `admin-users.service.ts`.

- [ ] **Step 1: Write failing unit tests**
  - Test `processAutomatedPayout` rejects in `NODE_ENV === "production"` unless `ENABLE_SANDBOX_SARIE_WIRE === "true"`.
  - Test `nfc-card/orders/route.ts` uses a 30-minute stale pending window (`30 * 60 * 1000`) instead of 2 minutes, and `recordNfcFinancialInvoice` applies `resolvePlatformTaxConfig()`.
  - Test `getPlatformAnalyticsData` excludes `DigitalOrder.isSandbox: true`, buckets `chartData` by calendar day (`YYYY-MM-DD`) rather than raw timestamp equality, and divides `YEARLY` invoices by 12 (`LIFETIME` excluded from recurring MRR).
  - Test `aggregateAnalyticsBreakdowns` uses full `groupBy` / total country denominator (not `take: 500` or top-6 denominator), and `getAdminUsersList({ status: "pro" })` filters active non-free subscribers.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/payout-nfc-analytics-hardening.test.ts`
  Expected: FAIL across all 4 groups.

- [ ] **Step 3: Implement guards & analytics fixes**
  - Gate `processAutomatedPayout` and stop returning fake carrier external tracking links for unprovided NFC tracking numbers.
  - Update NFC stale pending timeout (30 min) and `resolvePlatformTaxConfig()` in `recordNfcFinancialInvoice`.
  - Bucket admin chart rows by `toISOString().slice(0, 10)`, filter `isSandbox: false` on creator `digitalOrder` leaderboard, normalize recurring MRR, use `groupBy` / paginated aggregation in `analytics-breakdown.service.ts` + `revenue-analytics.service.ts`, and implement `status === "pro"` + bounded audit fetch in `admin-users.service.ts`.

- [ ] **Step 4: Run verification**
  Run: `npx tsc --noEmit && npx vitest run tests/unit/payout-nfc-analytics-hardening.test.ts tests/unit/admin-analytics-service.test.ts tests/unit/admin-analytics-and-quotas.test.tsx tests/unit/storage-vault.test.ts`
  Expected: PASS (`0` errors, all files `<= 250` lines).

- [ ] **Step 5: Commit**
  ```bash
  git add src/app/api/admin/payouts/ src/app/api/nfc-card/ src/features/settings/server/payout-gateway.service.ts src/features/nfc-card/ src/features/payments/services/nfc-capture.helper.ts src/features/analytics/ src/features/admin/server/ tests/unit/payout-nfc-analytics-hardening.test.ts
  git commit -m "fix(analytics,payouts,nfc): remove remaining stubs and fix SQL/date analytics accuracy"
  ```

---

### Task 6: Universal `enforceSameOrigin` CSRF Coverage & Public/Mutation Rate Limiting

**Files:**
- Modify: `src/middleware.ts:45-65`
- Modify: `src/shared/lib/request-security.ts:19-60`
- Modify: High-risk mutating routes lacking `enforceSameOrigin`: `src/app/api/settings/payouts/route.ts`, `src/app/api/settings/subscription/route.ts`, `src/app/api/settings/webhooks/route.ts`, `src/app/api/profile/custom-domain/route.ts`, `src/app/api/orders/recovery/route.ts`, `src/app/api/settings/newsletter/broadcast/route.ts`, `src/app/api/products/vault/upload/route.ts`, `src/app/api/nfc-card/orders/route.ts`, `src/app/api/nfc-card/route.ts`, `src/app/api/bio/[username]/checkout/claim/route.ts`, `src/app/api/bio/[username]/reviews/route.ts`, `src/app/api/auth/resend-verification/route.ts` (+ remaining authenticated creator/admin mutating handlers — extract middleware/helper where clean!)
- Modify: Unthrottled public/expensive routes: `src/app/api/subscriptions/checkout/route.ts`, `src/app/api/subscriptions/validate-coupon/route.ts`, `src/app/api/bio/social-counter/route.ts`, `src/app/api/products/ai-generate/route.ts`, `src/app/api/auth/sessions/[id]/route.ts`, `src/app/api/auth/sessions/revoke-others/route.ts`, `src/app/api/payments/webhook/[gateway]/route.ts`, `src/app/api/subscriptions/webhooks/[gateway]/route.ts`
- Test: `tests/unit/api-csrf-and-rate-limit-coverage.test.ts`

**Interfaces:**
- Produces: centralized `enforceApiMutationCsrf(req)` in `src/middleware.ts` exempting ONLY signed PSP/social webhooks + public unauthenticated endpoints (while preserving in-route `enforceSameOrigin` checks across all sensitive routes) + `enforceRateLimitAsync` coverage on coupon validation, checkout, payouts, broadcast, and webhooks.

- [ ] **Step 1: Write failing security tests**
  - Test cross-site (`Origin: https://evil.example` / `sec-fetch-site: cross-site`) `POST`/`PATCH`/`DELETE` requests return `403` across `/api/settings/payouts`, `/api/settings/subscription`, `/api/profile/custom-domain`, `/api/settings/webhooks`, `/api/orders/recovery`, `/api/settings/newsletter/broadcast`, `/api/products/vault/upload`, and `/api/nfc-card/orders`.
  - Test rapid calls (`> maxAttempts`) to `/api/subscriptions/validate-coupon`, `/api/subscriptions/checkout`, `/api/settings/payouts`, `/api/bio/social-counter`, and `/api/auth/sessions/revoke-others` return `429`.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/api-csrf-and-rate-limit-coverage.test.ts`
  Expected: FAIL (`200`/`401` instead of `403`, missing `429`).

- [ ] **Step 3: Implement universal CSRF & missing rate limits**
  - Expand `middleware.ts` CSRF coverage for all cookie-authenticated `/api/**` mutations (explicitly excluding signed server-to-server webhook paths `/api/payments/webhook/`, `/api/subscriptions/webhooks/`, `/api/webhooks/` and auth callbacks `/api/auth/callback/`).
  - Add direct in-route `enforceSameOrigin` + `enforceRateLimitAsync` to all financial, coupon, broadcast, payout, social-counter, AI-generation, session, and admin handlers cleanly without exceeding 250 lines.

- [ ] **Step 4: Run verification**
  Run: `npx tsc --noEmit && npx vitest run tests/unit/api-csrf-and-rate-limit-coverage.test.ts tests/unit/p0-security-remediation.test.ts tests/unit/rate-limiter.test.ts`
  Expected: PASS (`0` errors, all files `<= 250` lines).

- [ ] **Step 5: Commit**
  ```bash
  git add src/middleware.ts src/shared/lib/request-security.ts src/app/api/ tests/unit/api-csrf-and-rate-limit-coverage.test.ts
  git commit -m "security(api): enforce universal CSRF and rate limits across mutating and public endpoints"
  ```

---

### Task 7: Auth Step-Up, Facebook OAuth Linking, Live Username Check, `verifyNotice` & Honest Product UIs

**Files:**
- Create: `src/app/api/auth/check-username/route.ts`
- Modify: `src/features/auth/components/RegisterForm.tsx`
- Modify: `src/features/dashboard/components/DashboardShell.tsx` (show email-verification reminder + resend button when `?verifyNotice=1` or unverified user)
- Modify: `src/app/api/settings/profile/route.ts` & `src/features/settings/server/profile.service.ts` (require current password/2FA when changing `email` + dispatch `createAndSendVerificationToken`!)
- Modify: `src/app/api/settings/payouts/route.ts` (require current password verification when updating IBAN for credentials users)
- Modify: `src/features/settings/components/DangerZoneTab.tsx` (align copy honestly with admin deletion-review request + trigger `/api/settings/delete-request` pending state)
- Modify: `src/features/settings/components/SocialAutoDmCard.tsx` (remove/disable unsupported `TIKTOK`/`X` creation and clearly label global Instagram token scope)
- Modify: `src/features/auth/server/auth-callbacks.helper.ts` (handle verified Facebook email / document safe manual link path)
- Modify: `src/features/subscriptions/services/webhook-lifecycle.service.ts` (enforce coupon `maxUsesPerUser` & prevent cross-subscription cancellation overwrite in `subscriptions/webhooks/[gateway]`)
- Test: `tests/unit/auth-stepup-and-honest-ux.test.tsx`

**Interfaces:**
- Produces: `GET /api/auth/check-username?username=...` returning `{ available: boolean, reason?: string }`; password step-up guard helper used on email & IBAN updates.

- [ ] **Step 1: Write failing tests**
  - Test `GET /api/auth/check-username` returns `{ available: false }` for reserved/existing usernames and `{ available: true }` for fresh valid usernames (rate-limited).
  - Test `PUT /api/settings/profile` rejects email change without valid `currentPassword` (when user has `passwordHash`), and dispatches verification token when email updates.
  - Test `DangerZoneTab` accurately tells the user an account-deletion review request is submitted (no false promise of immediate irreversible deletion) and `SocialAutoDmCard` does not allow creating broken `TIKTOK`/`X` rules.
  - Test `DashboardShell` renders a verification reminder & resend button when `?verifyNotice=1` is present.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/auth-stepup-and-honest-ux.test.tsx`
  Expected: FAIL (`check-username` missing, email changes without password, fake deletion text).

- [ ] **Step 3: Implement auth UX, step-up checks & honest settings copy**
  - Create `/api/auth/check-username`, wire debounced availability check in `RegisterForm.tsx`, render `?verifyNotice=1` alert banner in `DashboardShell.tsx`.
  - Add password step-up checks on email change (`profile.service.ts`) and IBAN update (`settings/payouts/route.ts`), and fix `webhook-lifecycle.service.ts` `maxUsesPerUser` + subscription isolation.
  - Update `DangerZoneTab.tsx` and `SocialAutoDmCard.tsx` (bilingual/i18n-ready with `useTranslation()` + `ar`/`en`/`fr` keys and logical CSS!).

- [ ] **Step 4: Run verification**
  Run: `npx tsc --noEmit && npm run lint -- --quiet && npm run test:unit`
  Expected: PASS (`0` TS errors, `0` lint errors, all unit test files pass, zero `src/` files > 250 lines).

- [ ] **Step 5: Commit**
  ```bash
  git add src/app/api/auth/ src/app/api/settings/ src/features/auth/ src/features/dashboard/ src/features/settings/ src/features/subscriptions/ src/shared/i18n/ tests/unit/auth-stepup-and-honest-ux.test.tsx
  git commit -m "feat(auth,settings,ux): add live username check, email/IBAN step-up, verifyNotice, and honest DangerZone/AutoDM UX"
  ```
