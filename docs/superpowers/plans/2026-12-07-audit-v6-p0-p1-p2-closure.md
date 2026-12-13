# Audit v6 P0/P1/P2 Hardening, Multilingual Parity & Product Completion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` or `superpowers:executing-plans` to implement this plan task-by-task. Execute inside worktree `/home/ammar/المشاريع/AN LINKS/.worktrees/audit-v5-hardening` (branch `fix/audit-v5-hardening` starting from `26053d8`), then merge cleanly into `main`.

**Goal:** Close all `27` verified findings (`7 P0`, `13 P1`, `7 P2`) from Comprehensive Audit v6 across payment capture/refund safety, quota enforcement, security/PWA, true `ar`/`en`/`fr` email & API localization, UI contrast/accessibility, and creator studio product completeness — then merge `fix/audit-v5-hardening` into `main`.

**Architecture:** Continue directly on the isolated worktree `.worktrees/audit-v5-hardening` (`fix/audit-v5-hardening` @ `26053d8`) so Plan 7 + Plan 8 ship together cleanly. Add `preferredLocale String? @default("ar")` via incremental Prisma migration `0002_preferred_locale` so asynchronous webhooks and cron emails know each user/buyer/client locale. Isolate new logic in small single-responsibility helpers/services under feature folders (`feature-modular-structure`), exporting public APIs through feature entrypoints only.

**Tech Stack:** Next.js 15 App Router, TypeScript, Prisma 6 (PostgreSQL + migrations), Tailwind CSS semantic tokens, Zod/custom validators, NextAuth v4, Vitest, ESLint (`--max-warnings 0`).

**Spec:** [egm_comprehensive_audit_v6.md](file:///home/ammar/.gemini/antigravity/brain/cb88b226-9a51-4538-a1bd-ae0b983c2ab3/egm_comprehensive_audit_v6.md)

## Global Constraints

- **Modular Structure (`feature-modular-structure`)**: One feature = one folder; one file = one responsibility (`<= 250` lines hard cap, target `~150` lines under `src/`); UI components must not call `fetch` directly inside business rules where feature `services/` or `hooks/` belong; shared utilities live in `src/shared/`; features import from sibling feature entrypoints (`index.ts` / `server.ts`), avoiding circular imports.
- **Verification Gate**: `LC_ALL=C find src -type f \( -name '*.ts' -o -name '*.tsx' \) -exec wc -l {} + | awk '$2 != "total" && $1 > 250'` returns `0` files; `npx prisma validate`; `npx tsc --noEmit` (`0` errors); `npm run lint -- --max-warnings 0`; `npm run test:unit` (`100%` offline, mocked `@/shared/db`); `NODE_OPTIONS="--no-network-family-autoselection --dns-result-order=ipv4first --max-old-space-size=4096" npm run build` passes.
- **TDD Discipline**: Every task starts with a failing Vitest test, verifies RED failure, implements minimal modular fix, verifies GREEN + `tsc` + `lint --max-warnings 0`, and commits atomically.

## Review Focus

1. **Late/Duplicate PSP Webhooks Under Concurrency**: Late `paid` webhooks arriving after 15m lock expiry, stock exhaustion, or concurrent refunds must atomically claim `REFUND_PENDING`, call the PSP refund once, transition to `REFUNDED` (or audit failure), and return HTTP `200` so gateways do not infinitely retry.
2. **Subscription Downgrade & Failed Early Renewal**: Failed payment webhooks for a future/checkout session must never mark a currently paid, unexpired `ACTIVE` subscription `PAST_DUE`; custom domains must stop resolving once active `allowCustomDomain` quota expires or refunds.
3. **Retroactive Earnings & Sandbox Isolation**: Sandbox transactions (`isSandbox: true`) or zero-price bookings (`amountPaid: 0`) must never produce withdrawable ledger balances or affiliate credits, even if creator edits `ConsultationService.price` later.
4. **Silent Fallback to Arabic in Async Mailers**: Background webhooks (`payment-capture`, `booking-capture`, `recurring-webhook`) and cron automations (`drip`, `recovery`, `renewal`) must use persisted `preferredLocale` rather than defaulting to `"ar"`.
5. **Custom Link Styling vs Semantic Contrast**: Custom button text colors (`link.customTextColor`) and theme styles must not be overridden by inner `text-on-surface`; custom `accentColor` buttons must use `getAccentContrastTextClass`.

---

### Task 1 (P0): Late Booking/Stock Auto-Refunds, Sandbox Affiliate Isolation & Zero-Booking Ledger Guard

**Files:**
- Create: `src/features/appointments/server/booking-late-refund.helper.ts` (`<= 95` lines)
- Modify: `src/features/appointments/server/booking-capture.service.ts:70-80`, `src/app/api/payments/webhook/[gateway]/route.ts:130-165`
- Modify: `src/features/payments/services/payment-capture.service.ts:60-138`
- Modify: `src/app/api/bio/[username]/checkout/route.ts:160-185`, `src/features/products/server/checkout-fulfillment.service.ts:160-180`
- Modify: `src/features/settings/server/payout-balance.helper.ts:124-138`, `src/features/appointments/server/bookings.service.ts:75-90`, `src/app/api/admin/bookings/route.ts:70-85`
- Test: `tests/unit/audit-v6-financial-p0-refunds-and-ledger.test.ts`

**Interfaces:**
- Produces: `refundLateClosedBookingIfLive(booking, expected)` returning `{ refunded: boolean; failed?: boolean }`; stock-exhausted parent `DigitalOrder` auto-refund returning `{ alreadyPaid: false, stockExhaustedRefunded: true, order }`.

- [ ] **Step 1: Write failing tests**
  - Test late PSP `paid` webhook hitting an `EXPIRED` or `CANCELLED` non-sandbox booking (`amountPaid > 0`, valid `paymentId`) triggers `executePspRefundIfLive`, transitions booking safely via atomic `CANCELLED` claim / `FinancialAuditLog` idempotency guard (`BOOKING_LATE_PAYMENT_REFUNDED`), and webhook returns HTTP `200` (not `{ ignored: true }` unrefunded).
  - Test parent `DigitalOrder` hitting `STOCK_EXHAUSTED` during `captureDigitalOrderByGatewayTxId` transitions parent + child pending bumps to `REFUND_PENDING` -> calls `executePspRefundIfLive` -> marks `REFUNDED`, returns HTTP `200` from `/api/payments/webhook/[gateway]` (no infinite `409` retry!).
  - Test `Sandbox` (`isSandbox: true`) or zero-amount `DigitalOrder` with `affiliateCode` never invokes `recordAffiliateConversionIfAttributed`.
  - Test `computeBalanceWithDb` computes `0` net balance on a booking with `amountPaid: 0, creatorNetAmount: 0` even after `service.price` is increased to `10000`.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/audit-v6-financial-p0-refunds-and-ledger.test.ts`
  Expected: FAIL (`alreadyClosed` returns `{ ignored: true }` without refund; `STOCK_EXHAUSTED` returns `409`; sandbox triggers affiliate credit; `computeBalanceWithDb` uses `service.price`).

- [ ] **Step 3: Implement Task 1 financial guards cleanly**
  - Create `booking-late-refund.helper.ts` (`<= 95` lines) mirroring `handleLateCancelledNfcPayment`, invoked when `captureBookingByPaymentId` encounters `CANCELLED`/`EXPIRED` non-sandbox booking with `amountPaid > 0`.
  - In `payment-capture.service.ts`: catch `STOCK_EXHAUSTED` for parent order -> transition parent (+ pending bumps) to `REFUND_PENDING` -> `executePspRefundIfLive` -> update `REFUNDED` (or audit `ORDER_OUT_OF_STOCK_REFUND_FAILED`) -> return cleanly so webhook responds HTTP `200`.
  - Guard `if (params.affiliateCode && !params.isSandbox && params.amount > 0)` in `checkout-fulfillment.service.ts` and `checkout/route.ts`.
  - Remove `service.price` fallback in `payout-balance.helper.ts`, `bookings.service.ts`, and `admin/bookings/route.ts` whenever `b.amountPaid === 0`.

- [ ] **Step 4: Run verification**
  Run: `npx tsc --noEmit && npm run lint -- --max-warnings 0 && npx vitest run tests/unit/audit-v6-financial-p0-refunds-and-ledger.test.ts tests/unit/payout-nfc-analytics-hardening.test.ts tests/unit/audit-v5-refund-webhook-and-claim.test.ts`
  Expected: PASS (`0` errors, `0` warnings).

- [ ] **Step 5: Commit**
  ```bash
  git add src/features/appointments/ src/features/payments/ src/features/products/ src/features/settings/ src/app/api/payments/ src/app/api/bio/ src/app/api/admin/bookings/ tests/unit/audit-v6-financial-p0-refunds-and-ledger.test.ts
  git commit -m "fix(payments,ledger): auto-refund late/out-of-stock captures and block sandbox affiliate & zero-booking inflation"
  ```

---

### Task 2 (P1+P2): Subscriptions, Admin Invoice/Payout Races, Recurring Course Ledger & Server Quota Closure

**Files:**
- Modify: `src/app/api/subscriptions/webhooks/[gateway]/route.ts:95-145`, `src/features/subscriptions/services/webhook-lifecycle.service.ts:200-245`
- Modify: `src/app/api/admin/payouts/route.ts:55-185`, `src/features/settings/server/payout-gateway.service.ts:25-75`
- Modify: `src/features/bio/services/profile.service.ts:154-185`
- Modify: `src/features/admin/server/financials/invoices.service.ts:87-192`
- Modify: `src/features/courses/server/recurring-webhook.service.ts:50-80`, `src/app/api/payments/webhook/[gateway]/route.ts:55-95`
- Modify: `src/features/ai/server/ai-bio-agent.service.ts:29-125`, `src/features/bio/services/profile.service.ts` (`allowAiCopilot` flag for widget)
- Modify: `src/app/api/analytics/route.ts`, `src/app/api/profile/route.ts`, `src/app/api/links/route.ts`, `src/app/api/links/[id]/route.ts`, `src/features/links/server/links-route.helper.ts`
- Modify: `src/features/nfc-card/server/nfc-fulfillment.service.ts:150-190`, `src/app/api/products/route.ts:80-100`, `src/app/api/products/[id]/route.ts:50-75`, `src/app/api/bio/[username]/checkout/route.ts:80,208-218`, `src/features/orders/server/order-refund.service.ts:75-160`
- Modify: `src/features/affiliate/server/affiliate.service.ts:130-165`, `src/features/subscriptions/utils/pricing-calculator.ts:40-115`, `src/features/scarcity/server/geo-pricing.service.ts:60-75`, `src/features/appointments/server/calendar-busy.helper.ts:10-40`
- Test: `tests/unit/audit-v6-subscriptions-quotas-and-ledger.test.ts`

**Interfaces:**
- Produces: Active subscription enforcement across `getPublicProfileByDomain`, `processBioAgentQuery`, `GET /api/analytics`, `PATCH /api/profile`, and link unarchive (`maxLinks`); transactional `refundAdminInvoice` claim (`REFUND_PENDING`), payout live balance re-verification, recurring course `DigitalOrder` + `CreatorLedgerEntry`, and transactional escrow settlement.

- [ ] **Step 1: Write failing tests**
  - Test `subscriptions/webhooks/[gateway]` processes `"canceled"` on an already-`PAID` invoice without early-returning `alreadyPaid` idempotency; test `processPaymentFailure` leaves unexpired `ACTIVE` subscription `ACTIVE`.
  - Test `PATCH /api/admin/payouts` rejects approval with `409`/`400` if subsequent refunds dropped creator balance below requested payout; test non-`SA` GCC IBAN returns explicit message on SARIE wire vs passing GCC validation.
  - Test `getPublicProfileByDomain` returns `null` when creator subscription `allowCustomDomain` is expired or missing.
  - Test `refundAdminInvoice` uses atomic `PAID -> REFUND_PENDING` claim lock (preventing double refund), preserves `role: "PRO"` if another active plan exists, and updates linked NFC order (`nfc:*`) or blocks direct conflict.
  - Test `handleRecurringSubscriptionWebhook` creates a `PAID` `DigitalOrder` and `CREDIT` `CreatorLedgerEntry`.
  - Test `processBioAgentQuery`, `GET /api/analytics` (strips detailed breakdowns on Free), `PATCH /api/profile`, and `PATCH /api/links/[id]` (unarchive exceeding `maxLinks`) enforce plan quotas.
  - Test `updateNfcOrderStatusByAdmin` blocks paid -> `CANCELLED`; `POST/PATCH /api/products` checks bump currency; `refundDigitalOrderByCreatorOrAdmin` disallows direct orphan child-bump refund; `settleEscrowCommissions` runs atomically inside `$transaction`; Google busy check spans `[startDateStr, endDateStr]`.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/audit-v6-subscriptions-quotas-and-ledger.test.ts`
  Expected: FAIL across all listed gaps.

- [ ] **Step 3: Implement modular fixes (keeping every `src/` file `<= 250` lines)**
  - Extract small focused helpers where needed (e.g. `src/features/subscriptions/server/plan-quota-guard.helper.ts` `<= 90` lines) so `profile.service.ts`, `analytics/route.ts`, and `links-route.helper.ts` share one canonical quota checker without duplicating logic!

- [ ] **Step 4: Run verification**
  Run: `npx tsc --noEmit && npm run lint -- --max-warnings 0 && npx vitest run tests/unit/audit-v6-subscriptions-quotas-and-ledger.test.ts tests/unit/audit-v5-bookings-sub-expiry-and-outbox.test.ts tests/unit/currencies-and-exchange-rates.test.ts tests/unit/plan-quota-enforcement.test.ts`
  Expected: PASS (`0` errors, `0` warnings).

- [ ] **Step 5: Commit**
  ```bash
  git add src/ tests/unit/audit-v6-subscriptions-quotas-and-ledger.test.ts
  git commit -m "fix(quotas,subscriptions,ledger): enforce plan quotas, lock invoice/payout races, and credit course renewals"
  ```

---

### Task 3 (P0+P1): Async Email `locale` Persistence/Propagation, `verify-link` Deleted Guard & PWA Service Worker Hardening

**Files:**
- Modify: `prisma/schema.prisma` (add `preferredLocale String @default("ar")` on `User`, `CreatorSubscriber`, `DigitalOrder`, `AppointmentBooking`)
- Create: `prisma/migrations/0002_preferred_locale/migration.sql` (generated via `prisma migrate diff`)
- Modify: `src/features/auth/services/email-verification.service.ts`, `src/features/auth/services/password-reset.service.ts`, `src/app/api/auth/{register,resend-verification,forgot-password}/route.ts`
- Modify: `src/features/products/server/checkout-fulfillment.service.ts`, `src/app/api/bio/[username]/checkout/route.ts`, `src/features/payments/services/payment-capture.service.ts`, `src/app/api/library/request/route.ts`
- Modify: `src/app/api/bio/[username]/appointments/book/route.ts`, `src/app/api/bio/bookings/[id]/route.ts`, `src/features/appointments/server/booking-capture.service.ts`
- Modify: `src/app/api/settings/newsletter/broadcast/route.ts`, `src/features/newsletter/server/broadcast-dispatch.helper.ts`, `src/features/newsletter/server/email-drip.service.ts`, `src/features/courses/server/membership-renewal.service.ts`, `src/features/products/server/checkout-recovery.service.ts`
- Modify: `src/app/api/bio/verify-link/route.ts:36-52`, `src/app/api/newsletter/unsubscribe/route.ts:40-45`, `public/sw.js`
- Test: `tests/unit/audit-v6-locale-propagation-and-security.test.ts`

**Interfaces:**
- Produces: Persisted `preferredLocale` on user/buyer/subscriber/booking + end-to-end `locale` parameter threading across auth, orders, bookings, library, broadcast, and cron mailers; safe offline `Response` fallback in `public/sw.js`; `isDeleted: false` guard in `verify-link`.

- [ ] **Step 1: Write failing tests**
  - Test `prisma/migrations/0002_preferred_locale/migration.sql` exists and adds `"preferredLocale"`; `prisma validate` succeeds.
  - Test `forgot-password`, `register`, `resend-verification`, `checkout`, `library/request`, `appointments/book`, `bio/bookings/[id]`, `newsletter/broadcast`, and `broadcast-dispatch.helper` pass non-`"ar"` locale (`"en"` / `"fr"`) from cookie/record down to `sendTransactionalEmail`.
  - Test `processPendingDripSequences`, `processMembershipLifecycle`, and `processAbandonedCheckoutsRecovery` dispatch `"en"` / `"fr"` emails using stored record/creator `preferredLocale`.
  - Test `POST /api/bio/verify-link` rejects soft-deleted creator (`isDeleted: true`) with `404`; `GET /api/newsletter/unsubscribe` invalid sig respects `?lang=en`.
  - Test `public/sw.js` does not precache dynamic `"/"` HTML blindly and guards `caches.match(...)` returning `undefined`.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/audit-v6-locale-propagation-and-security.test.ts`
  Expected: FAIL (`preferredLocale` missing, callers omit locale, `verify-link` missing `isDeleted`, `sw.js` unsafe fallback).

- [ ] **Step 3: Implement schema migration, locale propagation & SW/security fixes**
  - Update `prisma/schema.prisma`, generate `0002_preferred_locale/migration.sql` via `npx prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --script` (exact diff vs `0001_init`!) and `npx prisma generate`.
  - Thread `reqLocale` -> `preferredLocale` persistence and mailer calls cleanly; localize test broadcast prefix (`[Test]`/`[Aperçu]`/`[تجربة]`) and plain-text unsubscribe footer in `mailer-i18n.ts`.
  - Add `user.isDeleted` check in `verify-link/route.ts`; localize invalid signature HTML/text in `newsletter/unsubscribe/route.ts`.
  - Fix `public/sw.js` network catch fallback (`return cached || new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } });`) and restrict precache to locale-neutral static assets (`manifest.webmanifest`, SVGs).

- [ ] **Step 4: Run verification**
  Run: `npx prisma validate && npx tsc --noEmit && npm run lint -- --max-warnings 0 && npx vitest run tests/unit/audit-v6-locale-propagation-and-security.test.ts tests/unit/audit-v5-mailer-and-ui-i18n-parity.test.tsx tests/unit/password-reset.test.ts tests/unit/pwa-manifest.test.tsx`
  Expected: PASS (`0` errors, `0` warnings).

- [ ] **Step 5: Commit**
  ```bash
  git add prisma/ src/ public/sw.js tests/unit/audit-v6-locale-propagation-and-security.test.ts
  git commit -m "fix(i18n,security,pwa): propagate preferredLocale to all async emails, guard verify-link isDeleted, and harden sw.js"
  ```

---

### Task 4 (P0+P1+P2): Link Contrast Fix, Checkout `LanguageSwitcher` Placement, Light-Mode Polish & Accessibility

**Files:**
- Modify: `src/features/bio/components/LinkButton.tsx:48-55`, `src/features/bio/components/BentoLinkCard.tsx:130-140`
- Modify: `src/shared/ui/i18n/LanguageSwitcher.tsx:55-96`, `src/features/subscriptions/components/CheckoutPageClient.tsx:160-170`
- Modify: `src/features/bio/components/BioAiAgentWidget.tsx`, `src/features/bio/components/BioStoreCategoryTabs.tsx`, `src/features/bio/components/booking/BookingClientForm.tsx`, `src/features/bio/components/MediaKitInquiryForm.tsx`, `src/features/newsletter/components/NewsletterBioCardCustomizer.tsx`, `src/features/appearance/components/ThemePresetsGrid.tsx` (apply `getAccentContrastTextClass`)
- Modify: `src/app/(dashboard)/dashboard/settings/page.tsx:50-65` (replace nested `<main>` with `<div>`)
- Modify (`aria-label` / `htmlFor` + light-mode `border-outline-variant` & `dark:` text contrast): `AddLinkForm.tsx`, `LinkScheduleAndLockPanel.tsx`, `LinkAbTestingPanel.tsx`, `CreatorOrdersStudio.tsx`, `DigitalProductCreateForm.tsx`, `AvailabilityRulesTab.tsx`, `ReportModal.tsx`, `NewsletterBroadcastModal.tsx`, `PricingComparisonTable.tsx`, `AlternativeComparison.tsx`, `BioMediaEmbeds.tsx`, `CookieConsentBanner.tsx`, `HeroSection.tsx`, `PhoneMockup.tsx`, `PricingFaq.tsx`, `LoginForm.tsx`, `RegisterForm.tsx`, `NfcWriterBox.tsx`, `NfcOrderModal.tsx`, `DangerZoneTab.tsx`, `WhatsAppSettingsCard.tsx`, `LinkGateModal.tsx`, `BioNewsletterCard.tsx`
- Test: `tests/unit/audit-v6-ui-contrast-a11y-and-switcher.test.tsx`

**Interfaces:**
- Produces: `LanguageSwitcherProps.placement?: "top" | "bottom"` (`top-full mt-1.5` when `"bottom"`); `LinkButton` / `BentoLinkCard` `text-inherit`; valid single `<main>` landmark & labeled inputs; accessible light/dark and accent contrast across all interactive CTAs.

- [ ] **Step 1: Write failing tests**
  - Test `LinkButton` and `BentoLinkCard` titles use `text-inherit` (not `text-on-surface`) when rendered with custom button styles / `customTextColor`.
  - Test `<LanguageSwitcher variant="minimal" placement="bottom" />` and `CheckoutPageClient` render dropdown with `top-full` instead of `bottom-full`.
  - Test `BioAiAgentWidget` with bright `#4edea3` accent renders `text-slate-950`, and updates greeting if locale changes.
  - Test `SettingsPage` does not emit nested `<main>` tags; `AddLinkForm`, `LinkScheduleAndLockPanel`, and `ReportModal` inputs carry `aria-label` or associated `<label htmlFor>`.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/audit-v6-ui-contrast-a11y-and-switcher.test.tsx`
  Expected: FAIL (`text-on-surface`, `bottom-full`, contrast class mismatch, nested `<main>`, missing labels).

- [ ] **Step 3: Apply clean modular UI, contrast, placement, and a11y fixes**
  - Keep every edited component `<= 250` lines cleanly.

- [ ] **Step 4: Run verification**
  Run: `npx tsc --noEmit && npm run lint -- --max-warnings 0 && npx vitest run tests/unit/audit-v6-ui-contrast-a11y-and-switcher.test.tsx tests/unit/audit-v5-mailer-and-ui-i18n-parity.test.tsx tests/unit/i18n.test.ts`
  Expected: PASS (`0` errors, `0` warnings).

- [ ] **Step 5: Commit**
  ```bash
  git add src/ tests/unit/audit-v6-ui-contrast-a11y-and-switcher.test.tsx
  git commit -m "fix(ui,a11y): fix link title inheritance, checkout switcher placement, accent contrast, and form labels"
  ```

---

### Task 5 (P1): Complete Multilingual (`ar`/`en`/`fr`) Parity for APIs, Validators, DB Plans/Currencies, AI, CSV & Page Metadata

**Files:**
- Create: `src/shared/i18n/utils/api-messages.ts` (`<= 140` lines: locale-aware API error/CSV/AI/ledger helpers)
- Modify: `src/shared/i18n/dictionaries/{ar,en,fr}.*` symmetrically (keep 100% key parity!)
- Modify: Frontend validators/services/hooks: `useDashboardActions.ts`, `link.validator.ts`, `links.client.ts`, `auth.service.ts`, `newsletter.service.ts`, `settings.validator.ts`, `settings.client.ts`, `report.validator.ts`, `useDashboardPlan.ts`
- Modify: API/server localization: `auth/register/route.ts` (locale default bio), `analytics/export/route.ts` (localized CSV headers/status + `analytics/page.tsx` error handling), `ai/copilot/route.ts`, `ai-bio-agent.service.ts`, `ai-product-copilot.service.ts` (`ar`/`en`/`fr`), `subscriptions/{plans,checkout}/route.ts`, `currencies/route.ts`, `checkout-fulfillment.service.ts`, `orders/[id]/receipt/route.ts` / `order-receipt.service.ts`
- Modify: Plan/Currency/Country UI parity: `pricing/page.tsx` (`fr` name/description/features dictionary mapping), `DashboardPlanBadge.tsx`, `DashboardPlanPopover.tsx`, `ProductMarketingOptions.tsx`, `AffiliateLinksManager.tsx`, `NfcOrderFormFields.tsx` (`locale === "ar" ? c.nameAr : c.nameEn`)
- Modify: `generateMetadata()` in `src/app/page.tsx`, `src/app/features/page.tsx`, `src/app/privacy/page.tsx`, `src/app/terms/page.tsx`, `src/app/security/page.tsx`, `src/app/(public)/[username]/page.tsx`, `src/features/bio/utils/profile-metadata.utils.ts`
- Test: `tests/unit/audit-v6-full-i18n-api-validators-meta.test.tsx`

**Interfaces:**
- Produces: Zero hardcoded Arabic leaks in client validators, analytics CSV, AI fallbacks, plan badges/cards (`ar`/`en`/`fr`), country names, or `generateMetadata()` outputs when locale is `"en"` or `"fr"`.

- [ ] **Step 1: Write failing tests**
  - Test `validateLinkInput`, `report.validator`, `settings.validator` under `"en"` and `"fr"` emit non-Arabic error messages.
  - Test `GET /api/analytics/export?format=csv` with `anlinks_locale=en` emits English CSV headers (`Date,Profile Views`, etc.) without Arabic characters.
  - Test `GET /` and `GET /features` / `generateMetadata()` under `en` / `fr` return localized titles/descriptions.
  - Test `NfcOrderFormFields` renders Arabic country names in `ar` and English in `en`; `DashboardPlanBadge` / `PricingPage` localize paid plan labels cleanly in `en` / `fr`.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/audit-v6-full-i18n-api-validators-meta.test.tsx`
  Expected: FAIL (`link.validator` Arabic, `export` CSV Arabic, `features` static metadata Arabic, `useDashboardPlan` Arabic).

- [ ] **Step 3: Implement shared `api-messages.ts`, dictionary parity, validator/API/metadata localization**
  - Keep every `src/` file `<= 250` lines and verify `tests/unit/i18n.test.ts` key parity passes!

- [ ] **Step 4: Run verification**
  Run: `npx tsc --noEmit && npm run lint -- --max-warnings 0 && npx vitest run tests/unit/audit-v6-full-i18n-api-validators-meta.test.tsx tests/unit/i18n.test.ts tests/unit/public-portals-and-bio-i18n.test.tsx`
  Expected: PASS (`0` errors, `0` warnings).

- [ ] **Step 5: Commit**
  ```bash
  git add src/ tests/unit/audit-v6-full-i18n-api-validators-meta.test.tsx
  git commit -m "fix(i18n): localize validators, CSV exports, AI fallbacks, plan/currency UI, and page metadata"
  ```

---

### Task 6 (P1+P2): Course Quiz/Curriculum CRUD, Store/CRM/Booking UX Gaps, Bio Build Warning, Social Counter Honesty & Full Build Verification

**Files:**
- Modify: `src/app/api/courses/[productId]/curriculum/route.ts` (support lesson `PATCH`/`DELETE`, module edit/reorder), `src/features/courses/components/CourseCurriculumEditor.tsx` (selectable `correctIndex`, delete lesson button, edit title — split small helper/card component if approaching 250 lines!)
- Modify: `src/features/settings/components/profile/DigitalProductCreateForm.tsx` (hide `VaultFileUploader` when `productType` is `COURSE`/`MEMBERSHIP` unless needed, allow free course/bundle toggle `min={0}` when matched in API `products/[id]/route.ts`)
- Modify: `src/features/crm/components/AudienceCrmStudio.tsx:140-160` (add course student & sponsor inquiry localized tag filter pills)
- Modify: `src/features/bio/components/booking/BookingDateSlotStep.tsx:65-95` (handle `!res.ok` + `catch` error banner cleanly)
- Modify: `src/features/bio/components/ProfileCard.tsx:9-16` (remove duplicate `export { SocialIconsRow, SocialIconsRowProps }` so `src/features/bio/index.ts` builds with zero Webpack star-export warnings!)
- Modify: `src/features/bio/services/social-counter.service.ts:44-115` (add GitHub live public API read with SSRF/handle sanitization, and return explicit `available: false` instead of fabricated hash counts for unsupported platforms)
- Modify: `.github/workflows/ci.yml` (`next build` ipv4 flags cleanly documented)
- Test: `tests/unit/audit-v6-product-flows-and-hygiene.test.tsx`

**Interfaces:**
- Produces: Complete curriculum quiz `correctIndex` + lesson delete/edit; clean CRM/Booking/Store UX; zero `SocialIconsRow` Webpack warnings; honest social counter API without synthetic fake numbers.

- [ ] **Step 1: Write failing tests**
  - Test `CourseCurriculumEditor` lets creator select `correctIndex` (`1` or `2`, not hardcoded `0`) and calls `DELETE /api/courses/[id]/curriculum?lessonId=...`.
  - Test `DELETE /api/courses/[productId]/curriculum?lessonId=...` and `PATCH /api/courses/[productId]/curriculum` verify creator ownership and update/delete lessons.
  - Test `BookingDateSlotStep` renders explicit error message when availability fetch returns HTTP `500` instead of misleading `noSlots`.
  - Test `AudienceCrmStudio` includes course-buyer and sponsor tag filter options.
  - Test `fetchSocialCounter("instagram", "user")` returns `isSimulated: false, available: false` (no fake seeded follower counts), while `github` supports real fetch in non-test or clean unavailable fallback.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/audit-v6-product-flows-and-hygiene.test.tsx`
  Expected: FAIL (`correctIndex: 0`, missing `lessonId` delete/patch, swallowed availability error, missing CRM pills, seeded hash social count).

- [ ] **Step 3: Implement modular UI/API product fixes & remove duplicate re-export**
  - Check existing social-counter unit test (`tests/unit/social-counter.test.ts`) and keep backward-compatible properties while stopping deceptive fake counts in production/UI!

- [ ] **Step 4: Run FULL project verification gate**
  Run: `LC_ALL=C find src -type f \( -name '*.ts' -o -name '*.tsx' \) -exec wc -l {} + | awk '$2 != "total" && $1 > 250' && npx prisma validate && npx tsc --noEmit && npm run lint -- --max-warnings 0 && npm run test:unit && NODE_OPTIONS="--no-network-family-autoselection --dns-result-order=ipv4first --max-old-space-size=4096" npm run build`
  Expected: `0` `src/` files `> 250` lines, `prisma validate` PASS, `tsc` `0`, `eslint --max-warnings 0` `0`, all unit tests PASS, `next build` PASS without `SocialIconsRow` conflict warning.

- [ ] **Step 5: Commit**
  ```bash
  git add src/ .github/ tests/unit/audit-v6-product-flows-and-hygiene.test.tsx
  git commit -m "fix(products,courses,bio): complete curriculum CRUD/quiz, fix booking/CRM UX, remove fake social counts & bio star-export warning"
  ```

---

## Execution & Integration Handoff
After Task 6 passes and commits inside `.worktrees/audit-v5-hardening`:
1. Run 1 fresh Whole-Branch Final Reviewer over all commits (`4411b47..HEAD`) to confirm zero regressions.
2. Invoke `finishing-a-development-branch` to merge `fix/audit-v5-hardening` into `main` cleanly and remove the worktree, then optionally push `main` to `origin/main` upon user confirmation.
