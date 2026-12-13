# Plan 7: Audit v5 P0/P1/P2 Security, Commerce, Serverless & Multilingual Hardening

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate the 3 remaining P0 security/refund blockers and close all P1/P2 serverless storage, webhook/subscription gating, email/UI localization, theme contrast, Prisma migration, and E2E verification gaps identified in Audit v5.

**Architecture:** Harden boundaries strictly at the edge and server service layers—blocking non-test DNS simulation in production, propagating multi-currency codes across booking/invoice refunds, enforcing active subscription periods consistently, supporting S3/R2 presigned transfers beyond 4.5 MB, introducing a shared `mailer-i18n` helper across all 9 transactional mailers, and establishing an initial SQL migration baseline alongside honest E2E assertions. Keep every modified or created file under `src/` at or below 250 lines by decomposing helpers cleanly.

**Tech Stack:** Next.js 15 App Router, TypeScript, Prisma 6 (`PostgreSQL`), Vitest, ESLint (`--max-warnings 0`), Tailwind CSS v4, AWS S3 / Cloudflare R2 SigV4.

**Spec:** `/home/ammar/.gemini/antigravity/brain/cb88b226-9a51-4538-a1bd-ae0b983c2ab3/egm_comprehensive_audit_v5.md`

## Global Constraints

- Hard file length ceiling: **every** `.ts`/`.tsx` file under `src/` must remain `<= 250` lines (`wc -l`).
- `ar` / `en` / `fr` dictionary keys and UI fallbacks must maintain full symmetry (`dir="rtl"` for `ar`, `dir="ltr"` for `en`/`fr`).
- No `window.alert`, `window.confirm`, or `window.prompt`; use `ConfirmActionModal` / inline notifications.
- `npx prisma validate`, `npx tsc --noEmit`, `npm run lint -- --max-warnings 0`, `npm run test:unit` (100% offline, mocked `@/shared/db`), and `NODE_OPTIONS="--no-network-family-autoselection --dns-result-order=ipv4first --max-old-space-size=4096" npm run build` must all pass with exit code `0`.

## Review Focus

- Custom domain DNS verification in `NODE_ENV="production"` against `foo.example.com` or `bar.test` with `anlinks_verify_*` MUST perform real DNS lookup and NEVER return `method: "SIMULATED"`.
- Cancelling a `USD`/`AED`/`KWD` booking or refunding an international admin invoice MUST forward `currency` to `refundLivePspPayment` and MUST reject `PENDING`/`FAILED` admin invoices.
- Claiming `/api/bio/[username]/checkout/claim` for an `EXPIRED` or `CANCELLED` appointment booking MUST NOT leak `meetingUrl`.
- Calling `GET /api/orders/[id]/receipt?token=...` from browser link on `/library` MUST return printable HTML when requested without `Accept: application/json`, while preserving JSON API callers.
- Running `tests/e2e-live-test.mjs` against `/dashboard` without auth MUST verify unauthenticated `307` redirect (`redirect: "manual"`) instead of silently passing on `/login` `200 OK`.

---

### Task 1 (P0): Custom Domain Production Guard, Plan Quota Enforcement & Subpath Behavior

**Files:**
- Modify: `src/features/domains/services/dns-record-check.helper.ts:44-60`
- Modify: `src/features/domains/services/dns-verification.service.ts:30-115`
- Modify: `src/app/api/profile/custom-domain/route.ts:51-133`
- Create (if splitting `CustomDomainCard.tsx`, currently `248` lines): `src/features/settings/components/profile/CustomDomainDnsStatus.tsx`
- Modify: `src/features/settings/components/profile/CustomDomainCard.tsx`, `src/features/settings/components/profile/DnsInstructionsBox.tsx`
- Modify: `src/app/(public)/domain/[domain]/[...slug]/page.tsx`
- Modify: `src/shared/i18n/dictionaries/{ar,en,fr}.settings.ts` (hosting warning / apex hint / plan error keys)
- Test: `tests/unit/audit-v5-custom-domain-hardening.test.ts`

**Interfaces:**
- Consumes: `getActiveSubscriptionWhere` from `@/features/subscriptions/server/active-subscription.helper`.
- Produces: `assertCustomDomainQuota(userId: string): Promise<void>` in `dns-verification.service.ts` throwing localized/coded error when `allowCustomDomain !== true` (preserving existing tests that mock `profile` without mocking `userSubscription` by guarding `typeof prisma.userSubscription?.findFirst === "function"` cleanly or explicit test mocks).

- [ ] **Step 1: Write failing tests**
  - Test `checkDnsRecords("hack.example.com", "anlinks_verify_123")` with `NODE_ENV = "production"` mocks DNS failure (`ENOTFOUND`) and asserts `verified === false` (never `"SIMULATED"`).
  - Test `POST /api/profile/custom-domain` returns `403` when creator has active free plan (`allowCustomDomain: false`) and `200` when enabled (`allowCustomDomain: true`).
  - Test `CustomDomainSubpathPage` returns `notFound()` for arbitrary unknown subpath (`/random-nonexistent`) or resolves valid `/bookings/[id]` / `/certificates/[code]` cleanly.
  - Test `CustomDomainCard` displays non-blocking sync warning badge when `hostingSynced === false`.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/audit-v5-custom-domain-hardening.test.ts`
  Expected: FAIL (`SIMULATED` returns true in production, `POST` allows free tier `200`, subpath ignores `slug`).

- [ ] **Step 3: Implement DNS guard, quota gate, sync warning, and subpath handler**
  - Guard `checkDnsRecords` simulation branch with `process.env.NODE_ENV !== "production" && (domain.endsWith(".test") || domain.endsWith(".example.com"))` (plus keep `process.env.NODE_ENV === "test"`).
  - Check `PlanQuota.allowCustomDomain` inside `setCustomDomain` and `verifyCustomDomain` (returning explicit `403` from route catch).
  - Extract small UI status block so `CustomDomainCard.tsx` stays `<= 250` lines while showing `hostingSynced === false` warning and apex `@` instruction.
  - Route or `notFound()` unknown subpaths cleanly in `domain/[domain]/[...slug]/page.tsx`.

- [ ] **Step 4: Run verification**
  Run: `npx tsc --noEmit && npm run lint -- --max-warnings 0 && npx vitest run tests/unit/audit-v5-custom-domain-hardening.test.ts tests/unit/phase23-hardening.test.ts tests/unit/i18n.test.ts`
  Expected: PASS (`0` errors, `0` warnings).

- [ ] **Step 5: Commit**
  ```bash
  git add src/features/domains/ src/features/settings/components/profile/ src/app/api/profile/custom-domain/ src/app/\(public\)/domain/ src/shared/i18n/ tests/unit/audit-v5-custom-domain-hardening.test.ts
  git commit -m "fix(domains,security): block production DNS simulation, enforce plan quota, and surface Vercel sync warning"
  ```

---

### Task 2 (P0 + P1): Multi-Currency Refund Propagation, Paid-Only Admin Invoice Refunds, Webhook Signatures & `/claim` Hardening

**Files:**
- Modify: `src/features/appointments/server/booking-lock.helper.ts:15-100`
- Modify: `src/features/admin/server/financials/invoices.service.ts:87-126`
- Modify: `src/features/payments/services/psp-webhooks.service.ts:45-60`
- Modify: `src/app/api/bio/[username]/checkout/claim/route.ts:60-115`
- Test: `tests/unit/audit-v5-refunds-webhooks-and-claim.test.ts`

**Interfaces:**
- Consumes: `refundLivePspPayment` (`psp-refund.service.ts`), `executePspRefundIfLive` (`booking-lock.helper.ts`).
- Produces: Currency-accurate refunds for USD/AED/KWD/EGP bookings & admin invoices, Tap/Tabby header parity, safe `/claim` state handling.

- [ ] **Step 1: Write failing tests**
  - Test `finalizePaidBookingCancelWithRefund` with `{ amountPaid: 80, service: { currency: "USD" }, ... }` passes `currency: "USD"` to PSP refund.
  - Test `refundAdminInvoice` throws on `status: "PENDING"` or `"FAILED"`, and passes `currency: "USD"` when refunding a `"PAID"` USD invoice.
  - Test `verifyGatewayWebhookAuth` accepts `x-tap-signature` and `x-tabby-signature` headers with valid HMAC signatures.
  - Test `/api/bio/[username]/checkout/claim` does NOT return `meetingUrl` when booking status is `"EXPIRED"` or `"CANCELLED"`, and queries `parentOrderId: null` when looking up orders by `gatewayTxId`.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/audit-v5-refunds-webhooks-and-claim.test.ts`
  Expected: FAIL (`currency` omitted -> `"SAR"`, `PENDING` invoice refunded, `x-tap-signature` rejected, `meetingUrl` exposed on `EXPIRED`).

- [ ] **Step 3: Implement multi-currency refunds, invoice guard, header parity & `/claim` fixes**
  - Pass `currency: booking.service?.currency || "SAR"` in `finalizePaidBookingCancelWithRefund` (`booking-lock.helper.ts`).
  - Guard `if (invoice.status !== "PAID")` cleanly in `refundAdminInvoice` (`invoices.service.ts`) and pass `currency: invoice.currency`.
  - Add `h.get("x-tap-signature")` & `h.get("x-tabby-signature")` in `verifyGatewayWebhookAuth` (`psp-webhooks.service.ts`).
  - Return `expiredOrCancelled: true` (without `meetingUrl`) for non-pending/non-confirmed bookings in `checkout/claim/route.ts`, and add `parentOrderId: null` on the `gatewayTxId` / `clientReferenceId` match branch.

- [ ] **Step 4: Run verification**
  Run: `npx tsc --noEmit && npm run lint -- --max-warnings 0 && npx vitest run tests/unit/audit-v5-refunds-webhooks-and-claim.test.ts tests/unit/psp-refund.test.ts tests/unit/psp-refund-and-webhook-scoping.test.ts tests/unit/enrollment-booking-affiliate-parity.test.ts`
  Expected: PASS (`0` errors, `0` warnings).

- [ ] **Step 5: Commit**
  ```bash
  git add src/features/appointments/server/ src/features/admin/server/financials/ src/features/payments/services/ src/app/api/bio/\[username\]/checkout/claim/ tests/unit/audit-v5-refunds-webhooks-and-claim.test.ts
  git commit -m "fix(payments,refunds): propagate booking/invoice currency, verify Tap/Tabby headers, and harden checkout claim"
  ```

---

### Task 3 (P1): Live-Paid Booking `manageToken` Recovery, Admin Cancel Notification, Subscription Expiry Gating & Immediate Outbox Flush

**Files:**
- Modify: `src/features/appointments/server/booking-manage-token.helper.ts` (create helper `<= 60` lines for HMAC/verifiable stateless-compatible `manageToken` derivation alongside hash!)
- Modify: `src/features/appointments/server/booking-capture.service.ts:175-225`
- Modify: `src/app/api/admin/bookings/route.ts:115-134`
- Modify: `src/app/api/ai/copilot/route.ts:35-55`
- Modify: `src/features/appointments/server/booking-notifications.service.ts:25-55`
- Modify: `src/features/webhooks/services/webhook-outbox.service.ts`, `src/features/products/server/checkout-fulfillment.service.ts` (`<= 250` lines), `src/app/api/bio/[username]/subscribe/route.ts`, `src/features/courses/server/course-certificate.service.ts`
- Test: `tests/unit/audit-v5-bookings-subscriptions-and-outbox.test.ts`

**Interfaces:**
- Produces: `flushCreatorOutboxBestEffort(creatorId: string): Promise<void>` in `webhook-outbox.service.ts`; `createBookingManageToken` / `verifyBookingManageToken` reused in capture & manage portal.

- [ ] **Step 1: Write failing tests**
  - Test `confirmPendingBookingAtomic` passes a non-empty `manageToken` to `dispatchBookingSideEffects` for live PSP-confirmed bookings.
  - Test `PATCH /api/admin/bookings` (`status: "CANCELLED"`) invokes notification dispatch (`dispatchBookingSideEffects`).
  - Test `POST /api/ai/copilot` returns `403` when `userSubscription` has `status: "ACTIVE"` with expired `currentPeriodEnd < now` (or `getActiveSubscriptionWhere` filter passed).
  - Test `enqueueBookingWebhookTx` returns early (`webhookOutbox.create` not called) when creator has `activeSub === null` (free/expired tier).
  - Test digital order fulfillment / newsletter subscribe / certificate issuance triggers non-blocking outbox flush helper cleanly.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/audit-v5-bookings-subscriptions-and-outbox.test.ts`
  Expected: FAIL (`manageToken` undefined in capture, admin cancel silent, copilot allows expired, webhook fails open on null sub).

- [ ] **Step 3: Implement token derivation, admin cancel notify, active subscription filters & outbox flush**
  - Add HMAC-signed fallback/derivation in `booking-manage-token.helper.ts` so `confirmPendingBookingAtomic` attaches `manageToken` safely without needing DB column migration.
  - Dispatch notification helper inside `api/admin/bookings/route.ts` cancellation branch.
  - Pass `...getActiveSubscriptionWhere()` into `api/ai/copilot/route.ts:39`.
  - Flip `booking-notifications.service.ts:40` to `if (!activeSub?.plan?.quotas?.allowOutgoingWebhooks) return;` (fail-closed!).
  - Call `flushCreatorOutboxBestEffort(creatorId)` cleanly after digital order fulfillment, subscriber creation, and certificate creation without pushing `checkout-fulfillment.service.ts` above `250` lines.

- [ ] **Step 4: Run verification**
  Run: `LC_ALL=C wc -l src/features/appointments/server/*.ts src/features/products/server/checkout-fulfillment.service.ts && npx tsc --noEmit && npm run lint -- --max-warnings 0 && npx vitest run tests/unit/audit-v5-bookings-subscriptions-and-outbox.test.ts tests/unit/appointments.test.ts tests/unit/fix-wave-c2-subs-cron-analytics.test.ts`
  Expected: All files `<= 250` lines, PASS (`0` errors, `0` warnings).

- [ ] **Step 5: Commit**
  ```bash
  git add src/features/appointments/ src/app/api/admin/bookings/ src/app/api/ai/copilot/ src/features/webhooks/ src/features/products/server/ src/features/courses/server/ src/app/api/bio/\[username\]/subscribe/ tests/unit/audit-v5-bookings-subscriptions-and-outbox.test.ts
  git commit -m "fix(bookings,subscriptions,outbox): include manageToken on live capture, fail-closed webhooks/AI, and flush outbox"
  ```

---

### Task 4 (P1): Serverless Presigned Vault S3/R2 Mode, Distributed Rate-Limiter Hardening, `isDeleted` Exclusion, Guest HTML Receipt & Admin `deleted` Filter

**Files:**
- Create: `src/shared/lib/s3-presign.helper.ts` (`<= 90` lines, AWS SigV4 presigned `PUT`/`GET` URL helper for S3/R2)
- Modify: `src/shared/lib/storage.ts`, `src/app/api/products/vault/upload/route.ts`, `src/app/api/products/download/[productId]/route.ts`, `src/features/settings/components/profile/VaultFileUploader.tsx`
- Modify: `src/shared/lib/rate-limiter.ts:103-141`
- Modify: `src/app/sitemap.ts`, `src/app/api/og/[username]/route.tsx`, `src/app/go/[id]/route.ts`, `src/app/api/views/[username]/route.ts`, `src/features/bio/services/profile.service.ts:157-163`
- Create: `src/features/orders/server/order-receipt-html.helper.ts` (`<= 80` lines)
- Modify: `src/app/api/orders/[id]/receipt/route.ts`
- Modify: `src/app/api/admin/users/route.ts`, `src/features/admin/types/system.types.ts`, `src/features/admin/components/AdminUsersTab.tsx`, `src/shared/i18n/dictionaries/{ar,en,fr}.admin-ops.ts`
- Test: `tests/unit/audit-v5-vault-seo-receipt-and-admin-filter.test.tsx`

**Interfaces:**
- Produces: `createPresignedVaultUploadUrl` / `createPresignedVaultDownloadUrl` (`s3-presign.helper.ts`); printable ZATCA HTML renderer `renderReceiptHtml`.

- [ ] **Step 1: Write failing tests**
  - Test `createPresignedVaultUploadUrl` / `VaultFileUploader` enforces `accept` and `25 MB` client validation + uses presigned upload/download URLs when S3/R2 env vars are active (returning HTTP `302` redirect or signed `uploadUrl` without serverless `4.5 MB` body cap!).
  - Test `rate-limiter.ts` calls `EXPIRE` when Upstash returns `ttl === -1` and logs structured warning on Redis fallback.
  - Test `sitemap()`, `GET /api/og/[username]`, `GET /go/[id]` exclude `isDeleted: true` users, `/api/og` uses `anlinks.dev`, and `/api/views/[username]` returns `404` when user doesn't exist/deleted.
  - Test `GET /api/orders/[id]/receipt?token=...` returns `text/html` printable receipt when browser requests HTML (while JSON `Accept: application/json` still gets JSON), and `GET /api/admin/users?status=deleted` passes `status: "deleted"` through to `getAdminUsersList`.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/audit-v5-vault-seo-receipt-and-admin-filter.test.tsx`
  Expected: FAIL (`isDeleted` leaked, `anlinks.sa`, JSON receipt on HTML request, `deleted` mapped to `all`, missing presign).

- [ ] **Step 3: Implement presigned vault flow, Redis TTL fix, `isDeleted` sweeps, HTML receipt & admin `deleted` filter**
  - Keep `storage.ts <= 250` lines by placing SigV4 presigning in `s3-presign.helper.ts`.
  - Add `EXPIRE` recovery in `rate-limiter.ts` when `ttl === -1`.
  - Add `isDeleted: false` in `sitemap.ts`, `api/og/[username]/route.tsx` (updating `anlinks.sa` -> `anlinks.dev` and clean localized fallback copy), `go/[id]/route.ts`, `profile.service.ts:162`, and user existence/status check in `api/views/[username]/route.ts`.
  - Add printable HTML response branch in `api/orders/[id]/receipt/route.ts` when `!accept.includes("application/json") && format !== "json"` and `?token=` is present.
  - Expose `"deleted"` status option in `api/admin/users/route.ts`, `system.types.ts`, `AdminUsersTab.tsx`, and `*.admin-ops.ts`.

- [ ] **Step 4: Run verification**
  Run: `npx tsc --noEmit && npm run lint -- --max-warnings 0 && npx vitest run tests/unit/audit-v5-vault-seo-receipt-and-admin-filter.test.tsx tests/unit/admin-server-search-and-i18n.test.tsx tests/unit/payout-nfc-analytics-hardening.test.ts`
  Expected: PASS (`0` errors, `0` warnings).

- [ ] **Step 5: Commit**
  ```bash
  git add src/shared/lib/storage.ts src/shared/lib/s3-presign.helper.ts src/shared/lib/rate-limiter.ts src/app/api/products/ src/features/settings/components/profile/VaultFileUploader.tsx src/app/sitemap.ts src/app/api/og/ src/app/go/ src/app/api/views/ src/features/bio/services/ src/app/api/orders/ src/features/orders/server/ src/app/api/admin/users/ src/features/admin/ src/shared/i18n/ tests/unit/audit-v5-vault-seo-receipt-and-admin-filter.test.tsx
  git commit -m "fix(storage,seo,admin): support S3 presigned vault URLs, filter deleted users across public/admin, and serve buyer HTML receipts"
  ```

---

### Task 5 (P2): Multilingual Mailer Dispatcher, Plan/UI i18n Parity, Light-Mode Contrast & Honest Payout UX

**Files:**
- Create: `src/shared/i18n/utils/mailer-i18n.ts` (`<= 160` lines, localized strings + `dir` + `toIntlLocale` for auth, orders, library, bookings, drip, broadcast, renewal, recovery, welcome)
- Modify: `src/shared/lib/mailer.ts`, `src/features/products/server/order-access-email.helper.ts`, `src/features/orders/server/buyer-library.service.ts`, `src/features/appointments/server/booking-notifications.service.ts`, `src/features/newsletter/server/email-drip.service.ts`, `src/features/newsletter/server/broadcast-html.ts`, `src/features/courses/server/membership-renewal.service.ts`, `src/features/products/server/checkout-recovery.service.ts`, `src/app/api/bio/[username]/subscribe/route.ts`
- Modify: `src/app/layout.tsx`, `src/app/manifest.ts`, `src/app/pricing/page.tsx`, `src/app/pricing/layout.tsx` (create metadata layout for client pricing page), `src/features/settings/components/subscription/SubscriptionActivePlanCard.tsx`, `src/features/admin/components/payments/tabs/plans/PlanPricingCard.tsx`, `src/features/courses/components/CoursePortalView.tsx`, `src/features/bio/utils/store-checkout.client.ts`, `src/shared/ui/phone/PhoneBrowserBar.tsx`, `src/shared/ui/phone/FloatingMetricCards.tsx`, `src/app/api/upload/route.ts`, `src/app/api/nfc-card/orders/route.ts`, `src/features/products/server/checkout-fulfillment.service.ts`
- Modify (light-mode & contrast polish): `src/features/bio/components/BioStoreProductCard.tsx`, `src/features/bio/components/BioNewsletterCard.tsx`, `src/features/bio/components/FlashSaleCountdown.tsx`, `src/features/bio/components/ScarcityBadge.tsx`, `src/features/marketing/components/PricingCard.tsx`
- Modify (`SARIE`/IBAN honest copy): `src/shared/i18n/dictionaries/{ar,en,fr}.settings.ts` (+ `{ar,en,fr}.pricing.ts` / `common` showcase keys)
- Test: `tests/unit/audit-v5-mailer-and-ui-i18n-parity.test.tsx`

**Interfaces:**
- Produces: `resolveMailLocale(locale?: string | null): Locale` and localized HTML templates across all 9 transactional mailers (default `"ar"` when unspecified).

- [ ] **Step 1: Write failing tests**
  - Test `buildBroadcastHtml(..., { locale: "en" })` and `buildMembershipRenewalEmail(..., "fr")` / `sendPasswordResetEmail(..., { locale: "en" })` emit `dir="ltr"` and localized English/French copy (never hardcoded Arabic).
  - Test `PlanPricingCard` / `SubscriptionActivePlanCard` / `pricing` show English description/badge when `locale === "en"`.
  - Test `PhoneBrowserBar` and `FloatingMetricCards` render English showcase metrics/aria-labels under `I18nProvider initialLocale="en"`.
  - Test `BioNewsletterCard` and `BioStoreProductCard` compute accessible contrast on dark/light custom `accentColor` values without hardcoded clashing `text-white` on `#4edea3`.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/audit-v5-mailer-and-ui-i18n-parity.test.tsx`
  Expected: FAIL (`dir="rtl"` in mailers, `badgeAr` in EN, Arabic showcase text in Phone UI).

- [ ] **Step 3: Implement `mailer-i18n.ts`, propagate locale across mailers & components, and fix contrast tokens**
  - Keep `layout.tsx` `<body>` using resolved `initialFontClass` rather than hardcoded `font-plex`.
  - Replace hardcoded `border-white/*` / `text-white` / `text-slate-950` clashes in store/marketing cards with semantic outline tokens and luminance contrast selection.
  - Align creator payout settings copy honestly with manual admin review (`SARIE` production disabled notice) while keeping dictionary symmetry across `ar`/`en`/`fr`.

- [ ] **Step 4: Run verification**
  Run: `npx tsc --noEmit && npm run lint -- --max-warnings 0 && npx vitest run tests/unit/audit-v5-mailer-and-ui-i18n-parity.test.tsx tests/unit/i18n.test.ts tests/unit/public-portals-and-bio-i18n.test.tsx tests/unit/fix-wave-c2-subs-cron-analytics.test.ts`
  Expected: PASS (`0` errors, `0` warnings).

- [ ] **Step 5: Commit**
  ```bash
  git add src/shared/i18n/ src/shared/lib/mailer.ts src/shared/ui/phone/ src/app/layout.tsx src/app/manifest.ts src/app/pricing/ src/features/ src/app/api/upload/ src/app/api/nfc-card/ tests/unit/audit-v5-mailer-and-ui-i18n-parity.test.tsx
  git commit -m "fix(i18n,ux): localize transactional emails, plan badges, phone showcase, and improve light-mode contrast"
  ```

---

### Task 6 (P2): Prisma Baseline SQL Migration, API Raw Error Sanitization & Honest Live E2E Suite

**Files:**
- Create: `prisma/migrations/0001_init/migration.sql` & `prisma/migrations/migration_lock.toml`
- Modify: `package.json` (`db:migrate:deploy`, `test:e2e`), `.github/workflows/ci.yml` (`prisma migrate deploy` check)
- Modify: `tests/e2e-live-test.mjs` (`redirect: "manual"` auth check on `/dashboard`, EN/FR cookie/dir verification, PIN link status check)
- Create/Modify: `src/shared/lib/safe-api-error.ts` (`<= 40` lines) + sweep 500 catches in `src/app/api/` routes that expose raw `error.message` directly to clients
- Test: `tests/unit/audit-v5-migration-and-error-hygiene.test.ts`

**Interfaces:**
- Produces: Reproducible versioned Prisma SQL baseline and non-false-positive E2E script.

- [ ] **Step 1: Write failing hygiene & migration checks**
  - Test `prisma/migrations/migration_lock.toml` (`provider = "postgresql"`) and `prisma/migrations/0001_init/migration.sql` exist and contain core tables (`"User"`, `"DigitalOrder"`, `"FinancialInvoice"`, `"NfcCardOrder"`).
  - Test `tests/e2e-live-test.mjs` checks `redirect: "manual"` on unauthenticated `/dashboard` expecting `307`/`302` -> `/login` (never blind `200`), and verifies `en`/`fr` LTR rendering.
  - Test `getSafeApiErrorMessage` returns safe fallback instead of leaking raw database/Prisma stack strings in `500` responses.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/audit-v5-migration-and-error-hygiene.test.ts`
  Expected: FAIL (`prisma/migrations` absent, `e2e-live-test.mjs` missing `redirect: "manual"`).

- [ ] **Step 3: Generate baseline SQL migration, sanitize API 500 responses & harden E2E**
  - Run `npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script > prisma/migrations/0001_init/migration.sql` and write `migration_lock.toml` (`provider = "postgresql"`).
  - Update `.github/workflows/ci.yml` (`npx prisma migrate deploy` or baseline-aware CI verification) and add `db:migrate:deploy` / `test:e2e` to `package.json`.
  - Sanitize caught `500` responses across audited `src/app/api/**` routes with `getSafeApiErrorMessage` so internal SQL/SDK messages are logged server-side only.
  - Update `tests/e2e-live-test.mjs` with strict redirect & EN/FR checks (and optional authenticated flow when `E2E_TEST_EMAIL`/`E2E_TEST_PASSWORD` env vars are supplied).

- [ ] **Step 4: Run full project verification suite**
  Run: `LC_ALL=C find src -type f \( -name '*.ts' -o -name '*.tsx' \) -exec wc -l {} + | awk '$2 != "total" && $1 > 250' && npx prisma validate && npx tsc --noEmit && npm run lint -- --max-warnings 0 && npm run test:unit && NODE_OPTIONS="--no-network-family-autoselection --dns-result-order=ipv4first --max-old-space-size=4096" npm run build`
  Expected: `0` `src/` files `> 250` lines, `prisma validate` PASS, `tsc` `0`, `eslint --max-warnings 0` `0`, all Vitest unit tests PASS, `next build` PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add prisma/migrations/ package.json .github/workflows/ci.yml tests/e2e-live-test.mjs src/shared/lib/safe-api-error.ts src/app/api/ tests/unit/audit-v5-migration-and-error-hygiene.test.ts
  git commit -m "chore(db,e2e,security): add Prisma SQL baseline migration, harden E2E auth/i18n checks, and sanitize API errors"
  ```
