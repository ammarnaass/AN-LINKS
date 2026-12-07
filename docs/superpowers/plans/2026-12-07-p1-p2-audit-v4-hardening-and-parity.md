# Audit v4 Remediation Plan — Remaining P1/P2 Commerce, Tax Audit Preservation, Multi-Currency Analytics & Edge Hardening (Plan 6)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task inside an isolated git worktree. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close every remaining actionable P1/P2 gap identified in `egm_comprehensive_audit_v4.md` on top of `main` (`ea62766`): automated/late NFC card order refunds, live DB entitlement verification on `LOCKED_MEDIA` tokens + honest `PayPal`/`Fawry` UI guidance, non-destructive user anonymization & ZATCA/financial record retention (`onDelete: SetNull`/tombstone), multi-currency normalized analytics + booking revenue parity, and global error/public HTML i18n + Next.js 15 proxy IP/origin hardening.

**Architecture:** All financial mutations use idempotent atomic state transitions (`updateMany`) and out-of-transaction PSP calls with structured `FinancialAuditLog` fallback; schema retention uses `isDeleted` user anonymization plus `SetNull` foreign-key protection so tax/ledger history survives account removal; all `src/` files remain strictly $\le 250$ lines with 0 ESLint warnings.

**Tech Stack:** Next.js 15 App Router, React 19, Prisma ORM 6 (`prisma.config.ts`), Vitest offline unit suite, Tailwind logical utilities, `ar`/`en`/`fr` i18n dictionaries.

**Spec:** [`egm_comprehensive_audit_v4.md`](file:///home/ammar/.gemini/antigravity/brain/cb88b226-9a51-4538-a1bd-ae0b983c2ab3/egm_comprehensive_audit_v4.md)

## Global Constraints

- Every `.ts` and `.tsx` file created or edited across `src/` MUST remain $\le 250$ lines (`wc -l`).
- `npx prisma validate`, `npx tsc --noEmit`, `npm run lint -- --max-warnings 0`, `npm run test:unit`, and `NODE_OPTIONS="--no-network-family-autoselection --dns-result-order=ipv4first --max-old-space-size=4096" npm run build` MUST exit `0`.
- All unit tests under `tests/unit/` MUST run 100% offline with mocked `@/shared/db` and PSP HTTP calls (zero live `db.prisma.io:5432` or external network calls).
- Zero simulated live PSP/bank transfers (`SARIE`, fake tracking links, etc.).

## Review Focus

1. **NFC refund integrity:** Late payment on a `CANCELLED` `NfcCardOrder` (>30m stale cutoff) never silently swallows funds—triggers `refundLivePspPayment` (or logs `NFC_LATE_PAYMENT_REFUND_FAILED` in `FinancialAuditLog`), and admin `POST /api/admin/nfc-orders/[id]/refund` refunds `PAID_PENDING_PRINT`/`PRINTING` orders idempotently and updates linked `FinancialInvoice`.
2. **`LOCKED_MEDIA` revocation on refund:** Refunded `DigitalOrder` immediately blocks `POST /api/bio/unlock-media` even when the buyer replays an unexpired 30-day HMAC `entitlementToken`.
3. **ZATCA/ledger retention on deletion:** `executeAccountDeletion` never deletes `FinancialInvoice`, `FinancialAuditLog`, `DigitalOrder`, `CreatorLedgerEntry`, or `PayoutRequest`; instead scrubs PII, revokes OAuth/sessions/webhooks/links, marks user deleted, and preserves immutable tax records.
4. **Revenue & leaderboard parity:** Creator `getCreatorRevenueFunnel` normalizes multi-currency orders & paid non-sandbox `AppointmentBooking` revenue into `primaryCurrency`, and admin `topCreators` includes bookings and ranks by revenue first.
5. **Global errors & proxy IP hygiene:** Root error boundaries & public HTML routes respect active locale (`ar`/`en`/`fr`) and direction cleanly; `getClientIp` extracts trusted client IPs cleanly on self-hosted Next.js 15 without collapsing onto `127.0.0.1`.

---

### Task 1: NFC Card Order Refunds, Late Cancelled-Session Refunds & Real Gateway Code in Invoices

**Files:**
- Modify: `src/features/payments/services/nfc-capture.helper.ts:35-124` (`alreadyClosed` handling + real `gatewayCode` + `FinancialAuditLog` on invoice upsert error)
- Modify: `src/features/nfc-card/server/nfc-fulfillment.service.ts` (extract/add `refundNfcOrderByAdmin`, reusing `refundLivePspPayment`)
- Create: `src/app/api/admin/nfc-orders/[id]/refund/route.ts` (`POST` with `requireAdminSession`, `enforceSameOrigin`, `enforceRateLimitAsync`)
- Modify: `src/features/payments/services/psp-webhooks.service.ts` (propagate resolved `gatewayCode` cleanly into `captureNfcCardOrder` / late cancelled refund)
- Modify: `src/features/admin/components/nfc/AdminNfcOrderExpandedRow.tsx` (add `<ConfirmActionModal />` admin refund trigger for eligible paid NFC orders with `ar`/`en`/`fr` keys)
- Test: `tests/unit/nfc-refund-and-late-capture.test.ts`

**Interfaces:**
- Consumes: `refundLivePspPayment` from `@/features/payments/services/psp-refund.service`; `resolveRefundTargetId` for Stripe/Moyasar/Tap/Tamara/Tabby.
- Produces: `POST /api/admin/nfc-orders/[id]/refund` and automatic late-cancel refund handling in `captureNfcCardOrder`.

- [ ] **Step 1: Write failing unit tests**
  - Test `captureNfcCardOrder` when `nfcOrder.status === "CANCELLED"` and non-sandbox `gatewayTxId` arrives: triggers `refundLivePspPayment` outside `$transaction` and logs `NFC_LATE_PAYMENT_REFUNDED` or `NFC_LATE_PAYMENT_REFUND_FAILED` in `FinancialAuditLog` instead of silently returning `alreadyClosed`.
  - Test `POST /api/admin/nfc-orders/[id]/refund` rejects non-admin (`403`) & CSRF (`403`), transitions `PAID_PENDING_PRINT` -> `REFUNDING` -> `REFUNDED` (rolling back status if PSP fails), and marks matching `FinancialInvoice` `REFUNDED`.
  - Test `recordNfcFinancialInvoice` records actual `gatewayCode` (`stripe`/`moyasar`/`tap`/etc.) instead of `"psp"` and logs error instead of `.catch(() => {})`.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/nfc-refund-and-late-capture.test.ts`
  Expected: FAIL (`refund` route missing, `alreadyClosed` skips refund, `gatewayCode: "psp"`).

- [ ] **Step 3: Implement NFC late-capture refund, admin refund endpoint & invoice logging**
  - Update `captureNfcCardOrder` + `recordNfcFinancialInvoice`, implement `refundNfcOrderByAdmin`, create `POST /api/admin/nfc-orders/[id]/refund`, and add localized admin UI refund action in `AdminNfcOrderExpandedRow.tsx` (updating `{ar,en,fr}.admin-ops.ts`).

- [ ] **Step 4: Run verification**
  Run: `npx tsc --noEmit && npm run lint -- --max-warnings 0 && npx vitest run tests/unit/nfc-refund-and-late-capture.test.ts tests/unit/payout-nfc-analytics-hardening.test.ts tests/unit/nfc-3d-and-print.test.tsx tests/unit/i18n.test.ts`
  Expected: PASS (`0` errors, `0` warnings, all `src/` files `<= 250` lines).

- [ ] **Step 5: Commit**
  ```bash
  git add src/app/api/admin/nfc-orders/ src/features/payments/services/nfc-capture.helper.ts src/features/payments/services/psp-webhooks.service.ts src/features/nfc-card/ src/features/admin/components/nfc/ src/shared/i18n/ tests/unit/nfc-refund-and-late-capture.test.ts
  git commit -m "feat(nfc,refunds): add admin NFC refund endpoint and automatic late-cancel PSP refund"
  ```

---

### Task 2: Revoke `LOCKED_MEDIA` Entitlements on Refund & Explicit `PayPal`/`Fawry` Manual-Refund Guidance

**Files:**
- Modify: `src/app/api/bio/unlock-media/route.ts:45-60` (verify active non-refunded `PAID_ORDER_STATUSES` order in DB even when `token` verifies!)
- Modify: `src/features/bio/services/gated-media.service.ts` (support optional `orderId` claim / clean helper `hasActiveMediaEntitlement(prisma, productId, buyerEmail)`)
- Modify: `src/features/orders/server/order-refund.service.ts` (ensure manual-only error message for `paypal`/`fawry` propagates cleanly in `POST /api/orders/[id]/refund`)
- Modify: `src/features/bio/utils/store-filter.ts:23` (remove hardcoded `"محتوى حصري"` default label leakage -> rely on `t(...)` key in `BioStoreCategoryTabs`)
- Test: `tests/unit/locked-media-revocation-and-refunds.test.ts`

**Interfaces:**
- Produces: `hasActiveMediaEntitlement` preventing refunded `LOCKED_MEDIA` buyers from unlocking content with previously issued 30-day HMAC tokens.

- [ ] **Step 1: Write failing unit tests**
  - Test `POST /api/bio/unlock-media` with a valid HMAC `entitlementToken` when the underlying `DigitalOrder` is `REFUNDED` returns HTTP `403` (`"ORDER_REFUNDED_OR_INACTIVE"`), while active `PAID`/`DELIVERED` direct or parent-bundle orders succeed (`200`).
  - Test `POST /api/orders/[id]/refund` on a `paypal` / `fawry` live order preserves `PAID` status and returns clear `400` guidance explaining manual gateway portal refund is required.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/locked-media-revocation-and-refunds.test.ts`
  Expected: FAIL (`token` bypasses `DigitalOrder.status` check and unlocks refunded product).

- [ ] **Step 3: Implement DB entitlement check on token unlock & clean store-filter**
  - Add DB order/bundle active-status verification inside `POST /api/bio/unlock-media` when authenticating via `token`, and remove raw Arabic label dependency in `store-filter.ts`.

- [ ] **Step 4: Run verification**
  Run: `npx tsc --noEmit && npm run lint -- --max-warnings 0 && npx vitest run tests/unit/locked-media-revocation-and-refunds.test.ts tests/unit/fix-wave-b-commerce-balance.test.ts tests/unit/psp-refund.test.ts tests/unit/public-portals-and-bio-i18n.test.tsx`
  Expected: PASS (`0` errors, `0` warnings).

- [ ] **Step 5: Commit**
  ```bash
  git add src/app/api/bio/unlock-media/ src/features/bio/services/gated-media.service.ts src/features/bio/utils/store-filter.ts src/features/orders/server/order-refund.service.ts tests/unit/locked-media-revocation-and-refunds.test.ts
  git commit -m "fix(media,refunds): enforce active non-refunded order check on LOCKED_MEDIA token unlock"
  ```

---

### Task 3: Non-Destructive Account Deletion & Financial/ZATCA Record Retention

**Files:**
- Modify: `prisma/schema.prisma` (`User.isDeleted Boolean @default(false)`, `User.deletedAt DateTime?`, change `FinancialInvoice.userId`, `DigitalOrder` creator fallback, `CreatorLedgerEntry.userId`, `PayoutRequest.userId`, `FinancialAuditLog.adminId` to nullable + `onDelete: SetNull` or retain linked anonymized `User` tombstone cleanly so financial/ZATCA FKs never cascade-delete!)
- Modify: `src/features/admin/server/admin-users.service.ts:162-186` (`executeAccountDeletion` anonymizes PII, deletes auth sessions/OAuth/tokens/links/webhooks/drafts, retains `FinancialInvoice`/`CreatorLedgerEntry`/`DigitalOrder`/`PayoutRequest`/`FinancialAuditLog`, and sets `isDeleted: true` + filters deleted accounts out of public bio & active `getAdminUsersList` views cleanly!)
- Modify: `src/features/auth/server/auth-callbacks.helper.ts`, `src/features/auth/server/session-guard.ts`, `src/app/(public)/[username]/page.tsx`, `src/app/api/auth/check-username/route.ts` (treat `user.isDeleted === true` cleanly as deleted/unavailable!)
- Test: `tests/unit/account-anonymization-and-ledger-retention.test.ts`

**Interfaces:**
- Consumes: `syncEdgeAuthState` (`isDeleted: true`) so Redis Edge middleware blocks any lingering JWT instantly.
- Produces: Audit-safe account deletion preserving 100% of ZATCA invoices, creator ledgers, digital orders, and audit logs.

- [ ] **Step 1: Write failing unit tests**
  - Test `executeAccountDeletion` anonymizes email/name/username/passwordHash, revokes `UserSession` / `OAuth` accounts / `Link`s / webhooks, sets `isDeleted: true` + `syncEdgeAuthState(..., { isDeleted: true })`, and **never** calls `user.delete` or destroys `FinancialInvoice`, `CreatorLedgerEntry`, `DigitalOrder`, or `FinancialAuditLog`.
  - Test deleted users (`isDeleted: true`) are rejected during login/session guard (`session-guard.ts`) and public bio resolution (`[username]/page.tsx`).

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/account-anonymization-and-ledger-retention.test.ts`
  Expected: FAIL (`executeAccountDeletion` calls `tx.user.delete` cascading to financial tables).

- [ ] **Step 3: Update Prisma schema & implement PII anonymization + retention**
  - Add `User.isDeleted` / `deletedAt` + change financial FKs (`FinancialInvoice`, `FinancialAuditLog`, `CreatorLedgerEntry`, `PayoutRequest`, `DigitalOrder`) from `onDelete: Cascade` -> `SetNull`/`Restrict` safely in `prisma/schema.prisma`; run `npx prisma validate && npx prisma generate`.
  - Update `executeAccountDeletion` (`admin-users.service.ts`), `getAdminUsersList` (`isDeleted: false` default unless filtering deleted), `session-guard.ts` / `auth-callbacks.helper.ts`, and `[username]/page.tsx`.

- [ ] **Step 4: Run verification**
  Run: `npx prisma validate && npx tsc --noEmit && npm run lint -- --max-warnings 0 && npx vitest run tests/unit/account-anonymization-and-ledger-retention.test.ts tests/unit/admin-server-search-and-i18n.test.tsx tests/unit/phase23-hardening.test.ts`
  Expected: PASS (`0` errors, `0` warnings).

- [ ] **Step 5: Commit**
  ```bash
  git add prisma/schema.prisma src/features/admin/ src/features/auth/ src/app/\(public\)/ src/app/api/auth/ tests/unit/account-anonymization-and-ledger-retention.test.ts
  git commit -m "fix(privacy,compliance): anonymize deleted accounts and retain financial/ZATCA ledger history"
  ```

---

### Task 4: Multi-Currency Normalized Creator/Admin Analytics, Booking Revenue Inclusion & Locale Date Formatting

**Files:**
- Modify: `src/features/analytics/services/revenue-analytics.service.ts` (normalize multi-currency `DigitalOrder` AND paid non-sandbox `AppointmentBooking` rows into `primaryCurrency` via `CurrencyConfig` so `grossRevenue`, `netRevenue`, `paidOrdersCount`, `conversionRatePct`, and `utmBreakdown` reflect 100% of orders + bookings!)
- Modify: `src/features/admin/server/admin-analytics.service.ts` (include `AppointmentBooking` `{ status: { in: ["CONFIRMED", "COMPLETED"] }, isSandbox: false }` in `topCreators` revenue and sort descending by `revenue` first, `viewsCount` tie-breaker!)
- Modify: `src/app/api/analytics/route.ts:71-78` & `src/features/admin/server/admin-analytics.service.ts:91` (accept optional `locale` `"ar" | "en" | "fr"` via `toIntlLocale` instead of hardcoded `"ar-SA"`, defaulting to `"ar-SA"` for backward compatibility!)
- Test: `tests/unit/multi-currency-and-booking-analytics.test.ts`

**Interfaces:**
- Consumes: `CurrencyConfig` conversion helpers (`FALLBACK_RATES_TO_USD` / `toSar` or shared currency converter helper `<= 120` lines).
- Produces: Currency-normalized creator revenue funnel and booking-inclusive admin leaderboard sorted by real revenue.

- [ ] **Step 1: Write failing analytics accuracy tests**
  - Test `getCreatorRevenueFunnel` with mixed `SAR` + `USD` digital orders + paid `AppointmentBooking`: `grossRevenue` & `netRevenue` include normalized USD -> SAR and booking revenue rather than dropping non-primary currencies!
  - Test `getPlatformAnalyticsData` `topCreators` sorts highest-revenue creator first even when another creator has more clicks/views, and includes paid `AppointmentBooking` revenue.
  - Test `/api/analytics?locale=en` formats chart date labels using `"en-US"` rather than `"ar-SA"`.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/multi-currency-and-booking-analytics.test.ts`
  Expected: FAIL (USD orders dropped, bookings omitted, views-first sort, hardcoded `"ar-SA"`).

- [ ] **Step 3: Implement multi-currency normalization, booking aggregation & locale labels**
  - Extract clean conversion helper if needed (`<= 250` lines/file), update `revenue-analytics.service.ts`, `admin-analytics.service.ts` (+ `admin-analytics-metrics.helper.ts`), and `api/analytics/route.ts`.

- [ ] **Step 4: Run verification**
  Run: `npx tsc --noEmit && npm run lint -- --max-warnings 0 && npx vitest run tests/unit/multi-currency-and-booking-analytics.test.ts tests/unit/crm-and-revenue-analytics.test.ts tests/unit/payout-nfc-analytics-hardening.test.ts tests/unit/admin-analytics-service.test.ts tests/unit/analytics-api.test.ts tests/unit/fix-wave-c2-subs-cron-analytics.test.ts`
  Expected: PASS (`0` errors, `0` warnings).

- [ ] **Step 5: Commit**
  ```bash
  git add src/features/analytics/ src/features/admin/server/ src/features/orders/server/ src/app/api/analytics/ tests/unit/multi-currency-and-booking-analytics.test.ts
  git commit -m "fix(analytics): normalize multi-currency/booking revenue and rank admin leaderboard by revenue"
  ```

---

### Task 5: Global Error & Public HTML i18n/RTL Parity + Proxy IP & Origin Hardening

**Files:**
- Modify: `src/app/error.tsx`, `src/app/global-error.tsx` (localize `ar`/`en`/`fr` reading `anlinks_locale` cookie / `navigator.language` cleanly with matching `dir` and zero `font-cairo` override!)
- Modify: `src/app/nfc/[code]/route.ts`, `src/app/api/newsletter/unsubscribe/route.ts`, `src/app/api/bio/[username]/unsubscribe/route.ts` (read `anlinks_locale` cookie / `?lang=` or `Accept-Language` and emit localized HTML with `lang` + `dir="rtl" | "ltr"`)
- Modify: `src/shared/lib/rate-limit-ip.ts` (clean client IP parsing for Vercel `x-real-ip` / `x-vercel-forwarded-for`, Cloudflare `cf-connecting-ip`, and `TRUST_PROXY_HEADERS=true` without dead Next 14 `request.ip` assumption collapsing all self-hosted traffic to `"127.0.0.1"`—document/support `cf-connecting-ip` / `x-real-ip` safely when enabled)
- Modify: `src/shared/lib/request-security.ts` (trust `x-forwarded-host`/`x-forwarded-proto` only when `process.env.VERCEL === "1"` or `process.env.TRUST_PROXY_HEADERS === "true"`, otherwise prefer `req.headers.get("host")` / `req.nextUrl.origin`, and document non-browser empty-origin handling cleanly without breaking CSRF tests!)
- Test: `tests/unit/error-boundary-i18n-and-proxy-security.test.tsx`

**Interfaces:**
- Produces: Multilingual (`ar`/`en`/`fr`) root error pages & unsubscribe/NFC HTML responses + accurate proxy header trust boundary.

- [ ] **Step 1: Write failing tests**
  - Test `error.tsx` and `global-error.tsx` render English & French localized copy with `dir="ltr"` when `anlinks_locale=en|fr` cookie/lang is active.
  - Test `/api/newsletter/unsubscribe` & `/nfc/[code]` render localized `dir="ltr" lang="en|fr"` HTML when `anlinks_locale=en` or `?lang=fr` is set.
  - Test `getExpectedOrigin` ignores spoofed `x-forwarded-host` when `VERCEL` & `TRUST_PROXY_HEADERS` are unset, while honoring them when `TRUST_PROXY_HEADERS === "true"` or `VERCEL === "1"`.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/error-boundary-i18n-and-proxy-security.test.tsx`
  Expected: FAIL (`dir="rtl"` hardcoded in errors/unsubscribe/NFC; spoofed `x-forwarded-host` accepted).

- [ ] **Step 3: Implement multilingual error boundaries, public HTML & proxy hardening**
  - Extract a tiny shared HTML/locale helper (`src/shared/i18n/utils/public-html-locale.ts`, `<= 80` lines) shared by `error.tsx`, `global-error.tsx`, `/nfc/[code]`, and both unsubscribe routes; update `rate-limit-ip.ts` & `request-security.ts`.

- [ ] **Step 4: Run full project verification suite**
  Run: `LC_ALL=C find src -type f \( -name '*.ts' -o -name '*.tsx' \) -exec wc -l {} + | awk '$2 != "total" && $1 > 250' && npx prisma validate && npx tsc --noEmit && npm run lint -- --max-warnings 0 && npm run test:unit && NODE_OPTIONS="--no-network-family-autoselection --dns-result-order=ipv4first --max-old-space-size=4096" npm run build`
  Expected: `0` files `> 250` lines, `prisma validate` exits `0`, `tsc` `0` errors, `eslint` `0` warnings / `0` errors, ALL `tests/unit/` pass, `next build` exits `0`.

- [ ] **Step 5: Commit**
  ```bash
  git add src/app/error.tsx src/app/global-error.tsx src/app/nfc/ src/app/api/newsletter/unsubscribe/ src/app/api/bio/\[username\]/unsubscribe/ src/shared/lib/ src/shared/i18n/ tests/unit/error-boundary-i18n-and-proxy-security.test.tsx
  git commit -m "fix(i18n,security): localize root errors and public HTML routes, and tighten proxy origin trust"
  ```
