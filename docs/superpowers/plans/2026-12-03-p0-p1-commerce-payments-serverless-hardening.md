# P0/P1 Commercial Core, Payment Capture & Serverless Reliability Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate silent revenue/fulfillment bugs in live payment capture (`BUNDLE`, `Order Bump`, `APPOINTMENT`, `LIFETIME`), eliminate stock/coupon overselling races, prevent dropped async tasks on serverless runtimes, and gate/replace simulated external integrations.

**Architecture:** Harden transactional boundaries in `src/features/payments/services/payment-capture.service.ts`, `src/app/api/bio/[username]/checkout/route.ts`, `src/features/appointments/`, and `src/app/go/[id]/route.ts`. Wrap post-response side effects in Next.js 15 `after()` where response latency matters, and move optimistic checks into atomic `updateMany` database guards.

**Tech Stack:** Next.js 15 (`after` from `next/server`), Prisma ORM (`$transaction`), PostgreSQL, AES-256-GCM (`src/shared/lib/crypto.ts`), Vitest.

**Spec:** [`system_audit_report.md`](file:///home/ammar/.gemini/antigravity/brain/cb88b226-9a51-4538-a1bd-ae0b983c2ab3/system_audit_report.md)

---

## Global Constraints

- Every `.ts`/`.tsx` file created or modified must remain $\le 250$ lines.
- Zero simulated success statuses in production (`SARIE_INSTANT`, `Social Auto-DM`, `Web Push`, `refundLivePspPayment`) — fail explicitly when unconfigured or unsupported.
- All financial captures must verify both currency and total gross amount (including child order bumps).

## Review Focus

1. **Bundle & Order Bump live capture:** Purchasing a `BUNDLE` or a product with an Order Bump via Stripe/Moyasar/Tap must deliver all bundle items, enroll courses, and verify total gross paid amount.
2. **Concurrent stock & coupon exhaustion:** Two parallel checkout/webhook requests for the last stock unit or last coupon use must result in strictly 1 success and 1 rejection (`409` or `400`).
3. **Serverless isolate freeze after redirect/response:** `/go/[id]` click tracking & A/B counters and post-checkout emails/CRM/webhooks must survive serverless response completion via `after()`.
4. **Honest PSP refunds:** Refunding a `tap`/`tamara`/`tabby`/`paypal` invoice must not mark the DB invoice `REFUNDED` unless an actual gateway refund succeeds (or an explicit manual-refund-only flag is chosen by admin).
5. **LIFETIME subscription preservation:** Renewing/capturing a `LIFETIME` plan webhook must not downgrade `billingCycle` to `MONTHLY`.

---

### Task 1: Fix `BUNDLE`, `Order Bump` Fulfillment & Gross Amount Validation in `payment-capture.service.ts`

**Files:**
- Modify: `src/features/payments/services/payment-capture.service.ts:15-212`
- Test: `tests/unit/phase14-e2e-commerce-flow.test.ts`, `tests/unit/order-bump.test.ts`

**Interfaces:**
- Consumes: `runPaidOrderSideEffects(params)` from `@/features/products/server/checkout-fulfillment.service`.
- Produces: Verified gross total check (parent + pending child bump orders), `bundleProductIds: existing.product.bundleProductIds`, and `hasOrderBump: childBumpsCount > 0` passed to `runPaidOrderSideEffects()`.

- [ ] **Step 1: Write failing tests in `tests/unit/phase14-e2e-commerce-flow.test.ts`**
  - Assert `captureDigitalOrderByGatewayTxId` rejects underpaid total when parent ($50) + child bump ($20) receives `paidAmount: 50`.
  - Assert `captureDigitalOrderByGatewayTxId` passes `bundleProductIds` and `hasOrderBump: true` to `runPaidOrderSideEffects` when `existing.product.productType === "BUNDLE"` and a child bump exists.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/phase14-e2e-commerce-flow.test.ts tests/unit/order-bump.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement fix in `payment-capture.service.ts` (split helper if file > 250 lines)**
  - Query pending child bump orders (`prisma.digitalOrder.findMany({ where: { parentOrderId: existing.id, status: "PENDING" } })`) before the `paidAmount` check so `expectedTotal = existing.amount + sum(childBumps)`.
  - Pass `bundleProductIds: existing.product.bundleProductIds` and `hasOrderBump: capturedBumpsCount > 0` to `runPaidOrderSideEffects`.

- [ ] **Step 4: Run tests to verify pass**
  Run: `npx vitest run tests/unit/phase14-e2e-commerce-flow.test.ts tests/unit/order-bump.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/features/payments/services/payment-capture.service.ts tests/unit/phase14-e2e-commerce-flow.test.ts tests/unit/order-bump.test.ts
  git commit -m "fix(payments): verify parent+bump totals and pass bundleProductIds on live PSP capture"
  ```

---

### Task 2: Booking Amount/Currency Verification & `LIFETIME` / Sandbox Subscription Fixes

**Files:**
- Modify: `src/features/appointments/server/booking-capture.service.ts:10-40`
- Modify: `src/features/payments/services/payment-capture.service.ts:204-213`
- Modify: `src/app/api/subscriptions/webhooks/[gateway]/route.ts:129-154`
- Modify: `src/app/api/subscriptions/checkout/route.ts:190-210`
- Test: `tests/unit/appointments-locking.test.ts`, `tests/unit/webhook-lifecycle.test.ts`

- [ ] **Step 1: Write failing tests**
  - Test `confirmPendingBookingAtomic(gatewayTxId, { paidAmount, paidCurrency })` throws `WEBHOOK_CURRENCY_MISMATCH` / `WEBHOOK_AMOUNT_UNDERPAID`.
  - Test `subscriptions/webhooks/[gateway]` preserves `billingCycle === "LIFETIME"` with far-future/null renewal without overwriting to `MONTHLY`.
  - Test `subscriptions/checkout` honors `ALLOW_SANDBOX_CHECKOUT === "true"` consistently when computing `shouldInstantActivate`.

- [ ] **Step 2: Run tests to verify failure**
  Run: `npx vitest run tests/unit/appointments-locking.test.ts tests/unit/webhook-lifecycle.test.ts`

- [ ] **Step 3: Implement fixes in `booking-capture.service.ts`, `payment-capture.service.ts`, `webhooks/[gateway]/route.ts`, and `subscriptions/checkout/route.ts`**

- [ ] **Step 4: Run tests to verify pass**
  Run: `npx vitest run tests/unit/appointments-locking.test.ts tests/unit/webhook-lifecycle.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/features/appointments/server/booking-capture.service.ts src/features/payments/services/payment-capture.service.ts src/app/api/subscriptions/webhooks/\[gateway\]/route.ts src/app/api/subscriptions/checkout/route.ts tests/unit/appointments-locking.test.ts tests/unit/webhook-lifecycle.test.ts
  git commit -m "fix(billing): validate booking capture amounts, preserve LIFETIME cycle, and fix sandbox flag"
  ```

---

### Task 3: Atomic Stock & Coupon Usage Guards Against Concurrent Overselling

**Files:**
- Modify: `src/app/api/bio/[username]/checkout/route.ts`
- Modify: `src/features/products/server/checkout-fulfillment.service.ts:172-186`
- Modify: `src/features/payments/services/payment-capture.service.ts:82-92`
- Modify: `src/features/subscriptions/services/webhook-lifecycle.service.ts:86-90`
- Test: `tests/unit/creator-coupons.test.ts`, `tests/unit/scarcity-engine.test.ts`

- [ ] **Step 1: Write failing concurrency/atomic guard tests**
  - Verify `digitalProduct.updateMany` uses `where: { id, OR: [{ stockLimit: null }, { salesCount: { lt: product.stockLimit } }] }` (or atomic increment inside `$transaction` checking `updated.salesCount <= updated.stockLimit` when `stockLimit != null`).
  - Verify coupon increment uses `updateMany` with `usedCount < maxUses` inside the transaction.

- [ ] **Step 2: Run tests to verify failure**
  Run: `npx vitest run tests/unit/creator-coupons.test.ts tests/unit/scarcity-engine.test.ts`

- [ ] **Step 3: Implement atomic stock & coupon conditional updates**

- [ ] **Step 4: Run tests to verify pass**
  Run: `npx vitest run tests/unit/creator-coupons.test.ts tests/unit/scarcity-engine.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/app/api/bio/\[username\]/checkout/route.ts src/features/products/server/checkout-fulfillment.service.ts src/features/payments/services/payment-capture.service.ts src/features/subscriptions/services/webhook-lifecycle.service.ts tests/unit/creator-coupons.test.ts tests/unit/scarcity-engine.test.ts
  git commit -m "fix(commerce): enforce atomic stock and coupon limit guards in checkout and capture"
  ```

---

### Task 4: Prevent Serverless Async Drops Using Next.js `after()`

**Files:**
- Modify: `src/app/go/[id]/route.ts:78-95`
- Modify: `src/features/products/server/checkout-fulfillment.service.ts:55-145`
- Modify: `src/app/api/bio/[username]/appointments/book/route.ts:140-160`
- Modify: `src/app/api/bio/[username]/subscribe/route.ts:115-150`
- Test: `tests/unit/live-capture-integrity.test.ts`, `tests/unit/certificates-and-utm-clicks.test.ts`

- [ ] **Step 1: Write tests verifying `after()` scheduling (with safe fallback when running outside Next request scope in Vitest)**
  - Create helper `runInBackground(fn: () => Promise<unknown>)` in `src/shared/lib/background-task.ts` ($\le 30$ lines) that calls `after(fn)` inside Next.js request context and falls back to `await fn()` or safe catch in unit test contexts.

- [ ] **Step 2: Replace bare fire-and-forget `void ...` and unawaited `recordLinkClick()` / `recordVariantClickTx()` calls with `runInBackground(...)` (or `await Promise.allSettled(...)` for critical transactional outbox enqueues)**

- [ ] **Step 3: Run tests**
  Run: `npx vitest run tests/unit/live-capture-integrity.test.ts tests/unit/certificates-and-utm-clicks.test.ts`
  Expected: PASS.

- [ ] **Step 4: Commit**
  ```bash
  git add src/shared/lib/background-task.ts src/app/go/\[id\]/route.ts src/features/products/server/checkout-fulfillment.service.ts src/app/api/bio/\[username\]/appointments/book/route.ts src/app/api/bio/\[username\]/subscribe/route.ts
  git commit -m "fix(serverless): schedule background analytics and notifications via Next.js after()"
  ```

---

### Task 5: Gate/Fix Simulated Production Stubs (`SARIE`, `Auto-DM`, `Web Push`, `Refunds`)

**Files:**
- Modify: `src/features/payments/services/psp-webhooks.service.ts:261-299` (split if > 250 lines)
- Modify: `src/features/notifications/server/web-push.service.ts:76-97`
- Modify: `src/features/social-commerce/server/social-autodm.service.ts:136-189`
- Modify: `src/features/admin/components/financials/` (or payouts modal — disable/label `SARIE_INSTANT` when `ENABLE_SANDBOX_SARIE_WIRE` is off)
- Test: `tests/unit/instant-sarie-payout.test.ts`, `tests/unit/web-push.test.ts`, `tests/unit/social-autodm.test.ts`

- [ ] **Step 1: Write failing tests**
  - `refundLivePspPayment` returns `{ ok: false, error: "الاسترجاع الآلي غير مدعوم لهذه البوابة؛ نفّذ الاسترجاع يدوياً من لوحة البوابة أولاً" }` for `tap`/`tamara`/`tabby`/`paypal`/`fawry` instead of fake `{ ok: true }`.
  - `dispatchWebPushNotification` skips incrementing `sent` and returns `{ configured: false, sent: 0 }` when `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` are absent.
  - `dispatchAutoDmEvent` does not call Facebook Graph API for `TIKTOK`/`X` (returns `UNSUPPORTED_PLATFORM` / `NOT_CONFIGURED` instead of silently simulating success in production).

- [ ] **Step 2: Run tests to verify failure**
  Run: `npx vitest run tests/unit/instant-sarie-payout.test.ts tests/unit/web-push.test.ts tests/unit/social-autodm.test.ts`

- [ ] **Step 3: Implement strict production capability guards & update `.env.example` with missing documented env keys**

- [ ] **Step 4: Run tests to verify pass**
  Run: `npx vitest run tests/unit/instant-sarie-payout.test.ts tests/unit/web-push.test.ts tests/unit/social-autodm.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/features/payments/services/psp-webhooks.service.ts src/features/notifications/server/web-push.service.ts src/features/social-commerce/server/social-autodm.service.ts .env.example tests/unit/instant-sarie-payout.test.ts tests/unit/web-push.test.ts tests/unit/social-autodm.test.ts
  git commit -m "fix(integrations): fail honestly on unsupported PSP refunds, missing VAPID, and unconfigured Auto-DM"
  ```

---

### Task 6: Encrypt Google Calendar Tokens, Fix Timezone Bounds & Normalize Multi-Currency Affiliates

**Files:**
- Modify: `src/features/appointments/server/google-calendar.service.ts:109-195`
- Modify: `src/features/affiliate/server/creator-affiliate.service.ts:220-260`
- Test: `tests/unit/google-calendar-sync.test.ts`, `tests/unit/appointments-timezone.test.ts`

- [ ] **Step 1: Write failing tests**
  - Verify Google Calendar `accessToken` and `refreshToken` are encrypted via `encryptSecret()` before DB write and decrypted via `resolveStoredSecret()` on read.
  - Verify `fetchGoogleCalendarBusySlots` uses `getUtcBoundsForCreatorDate(dateStr, creatorTimezone)` rather than `${dateStr}T00:00:00.000Z`.
  - Verify `recordAffiliateConversionIfAttributed` converts order commission to SAR (using `exchangeRateToUSD`) before incrementing `AffiliateLink.totalEarnedSar`.

- [ ] **Step 2: Run tests, implement fixes, re-run tests**
  Run: `npx vitest run tests/unit/google-calendar-sync.test.ts tests/unit/appointments-timezone.test.ts`
  Expected: PASS.

- [ ] **Step 3: Commit**
  ```bash
  git add src/features/appointments/server/google-calendar.service.ts src/features/affiliate/server/creator-affiliate.service.ts tests/unit/google-calendar-sync.test.ts tests/unit/appointments-timezone.test.ts
  git commit -m "security(calendar,affiliate): encrypt OAuth calendar tokens, fix creator timezone bounds, normalize SAR commissions"
  ```

---

### Task 7: Cron Coverage (`vercel.json`), Docker Vault Storage Guard & Missing DB Indexes

**Files:**
- Modify: `vercel.json`
- Modify: `src/lib/storage.ts:140-165`
- Modify: `prisma/schema.prisma` (`DigitalOrder` indexes, `CourseCertificate.enrollmentId` index, `DigitalProduct -> User` relation)
- Test: `tests/unit/db-schema.test.ts`, `tests/unit/email-drip-and-cron.test.ts`

- [ ] **Step 1: Write failing schema & storage production-guard tests**
  - Assert `uploadPrivateVaultObject` throws in `NODE_ENV === "production"` when S3 is unconfigured (matching `uploadProcessedImage`).
  - Assert `DigitalOrder` has `@@index([gatewayTxId])` and `@@index([buyerEmail, status])`.

- [ ] **Step 2: Apply updates to `vercel.json` (schedule `/api/cron/marketing-automations`), `src/lib/storage.ts`, and `prisma/schema.prisma`**

- [ ] **Step 3: Validate schema & run tests**
  Run: `npx prisma validate && npx prisma generate && npx vitest run tests/unit/db-schema.test.ts tests/unit/email-drip-and-cron.test.ts`
  Expected: PASS.

- [ ] **Step 4: Commit**
  ```bash
  git add vercel.json src/lib/storage.ts prisma/schema.prisma tests/unit/db-schema.test.ts tests/unit/email-drip-and-cron.test.ts
  git commit -m "chore(infra,db): schedule marketing cron, enforce S3 in prod vault, and add DigitalOrder indexes"
  ```
