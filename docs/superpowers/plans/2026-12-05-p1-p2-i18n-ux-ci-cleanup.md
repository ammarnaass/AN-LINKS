# P1/P2 Complete i18n/RTL Parity, Pricing Disclosure, Server Admin Search & CI Cleanup Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Achieve full `ar`/`en`/`fr` localization and logical RTL/LTR symmetry across every remaining public, auth, bio, creator dashboard, and admin surface, align pricing/VAT disclosure and Admin Users server-side search, separate client/server barrel exports, clear remaining ESLint warnings, and harden CI + tests.

**Architecture:** Extract domain translation slices (`*.extra.ts` / feature dictionaries) to preserve full key parity under the 250-line file cap; unify public pricing presentation on `/api/subscriptions/plans`; pass `search`/`status` filters directly from `AdminUsersTab` to PostgreSQL pagination; split client/server barrels cleanly; restore green `tests/integration/` classification and add `eslint` to CI.

**Tech Stack:** Next.js 15 App Router, React 19, Tailwind CSS logical utilities, custom `i18n` context (`ar`/`en`/`fr`), ESLint 9, Vitest, GitHub Actions.

**Spec:** [`egm_comprehensive_audit_v2.md`](file:///home/ammar/.gemini/antigravity/brain/cb88b226-9a51-4538-a1bd-ae0b983c2ab3/egm_comprehensive_audit_v2.md)

## Global Constraints

- Every `.ts` and `.tsx` file created or edited across `src/` MUST remain $\le 250$ lines (`wc -l`).
- Zero forced `dir="rtl"` (except intentional semantic blocks) and zero physical Tailwind directional classes (`left-`, `right-`, `pl-`, `pr-`, `ml-`, `mr-`, `text-left`, `text-right`, `border-l`, `border-r`) in refactored components; always use logical classes (`start-`, `end-`, `ps-`, `pe-`, `ms-`, `me-`, `text-start`, `text-end`, `border-s`, `border-e`).
- All dictionaries (`ar`, `en`, `fr`) MUST maintain 100% key parity (`tests/unit/i18n.test.ts` verified with zero Arabic leakage inside `en` and `fr`).
- `npx tsc --noEmit`, `npm run lint`, and `npm run test:unit` MUST exit `0`.

## Review Focus

1. **Pricing copy truth & VAT clarity:** `/` and `/pricing` match live DB plans, disclose `+ 15% VAT` (when platform VAT applies) before checkout, and state `"16.67%"` / `"2 months free"` accurately instead of `"20% Off"` (and remove dead `landing-pricing.ts`).
2. **Zero mixed-language leakage across `en`/`fr`:** Switching locale to `en` or `fr` renders 100% localized content with `dir="ltr"` across `/privacy`, `/terms`, `/security`, `/features`, `/pricing`, `/forgot-password`, `/reset-password`, `/verify-email`, `/library`, `/learn/[productId]`, `/bookings/[id]`, `/certificates/[code]`, `/checkout`, `/dashboard/**`, and `/admin`.
3. **Admin Users server search across >50 accounts:** Typing a search query or toggling a role/status filter in `AdminUsersTab` queries `GET /api/admin/users?page=1&search=...&status=...` and updates `totalCount`/`totalPages` accurately instead of filtering only the first 50 cached rows.
4. **Client/Server bundle isolation:** Importing any UI component from `@/shared` or `@/features/*` never pulls Node-only `prisma`, `crypto`, or `server/*` modules into client bundles.
5. **CI completeness:** `.github/workflows/ci.yml` executes ESLint (`npm run lint -- --quiet`), `tsc --noEmit`, `npm run test:unit`, and `npm run build`, and `tests/integration/` contains zero broken unit-style stale specs (`persistent-nav-auth.test.ts`, `landing-stitch-9-exact.test.ts`).

---

### Task 1: Pricing Transparency (`15% VAT` & Accurate `2 Months Free` Savings), Live `/` Parity & Footer Targets

**Files:**
- Modify: `src/features/landing/components/PricingBannerSection.tsx`, `PricingHeader.tsx`, `PricingCard.tsx`, `PricingComparisonTable.tsx`, `PricingFaq.tsx`, `LandingFooter.tsx`
- Modify: `src/features/landing/constants/pricing-plans.ts`, `i18n/landing-ar.ts`, `landing-en.ts`, `landing-fr.ts`, `i18n/landing-pricing-tiers.ts`
- Delete: `src/features/landing/constants/landing-pricing.ts` (unused dead pricing constant — migrate any remaining test reference!)
- Modify: `src/features/subscriptions/components/CheckoutPageClient.tsx`, `CheckoutPaymentPanel.tsx`, `useSubscriptionCheckout.ts` (full `fr` localization + `<LanguageSwitcher />` on `/checkout` header)
- Modify: `src/features/landing/components/FeaturesDetailGrid.tsx` (remove unused `"sub-accounts"` icon key)
- Test: `tests/unit/pricing-disclosure-and-i18n.test.tsx`

**Interfaces:**
- Produces: unified live `/api/subscriptions/plans` pricing consumption in both `PricingBannerSection` (`/`) and `/pricing`, explicit VAT disclosure badge, accurate `"2 months free"` / `"17%"` discount copy, and complete `ar`/`en`/`fr` parity across `/pricing` and `/checkout`.

- [ ] **Step 1: Write failing parity & copy tests**
  - Assert no landing pricing copy advertises `20%` discount or `"Zero Hidden Fees"` without VAT note, and verify `CheckoutPaymentPanel` / `PricingCard` / `PricingBannerSection` display `fr` translations cleanly when `locale === "fr"` and display `/mo` suffix cleanly on yearly monthly equivalent.
  - Assert `LandingFooter` points contact/docs/support links cleanly without sending `"Contact Us"` to `/pricing`.
  - Assert `landing-pricing.ts` is deleted with zero imports in `src/` or `tests/`.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/pricing-disclosure-and-i18n.test.tsx`
  Expected: FAIL (`20%` savings text, English fallback for `fr`, hardcoded Arabic comparison table).

- [ ] **Step 3: Implement pricing disclosure, live `/` fetch, `fr` checkout support & footer cleanup**
  - Update `PricingBannerSection` to hydrate prices from `/api/subscriptions/plans` (falling back to `pricingTiers`), disclose VAT note cleanly, and align yearly savings text to `"2 months free (~17%)"`.
  - Localize `PricingHeader`, `PricingComparisonTable`, `PricingFaq`, and `PRICING_PLANS` cleanly via `useTranslation()` + dictionary keys across `ar`, `en`, `fr`, add `<LanguageSwitcher />` to `CheckoutPageClient`, remove `landing-pricing.ts`, and refine `LandingFooter` targets (`/support` or `/#faq` / `/features` / `/security`).

- [ ] **Step 4: Run verification**
  Run: `npx tsc --noEmit && npx vitest run tests/unit/pricing-disclosure-and-i18n.test.tsx tests/unit/pricing-calculator.test.ts tests/unit/subscription-checkout-and-header-badge.test.tsx tests/unit/landing-i18n.test.ts`
  Expected: PASS (`0` errors, all files `<= 250` lines).

- [ ] **Step 5: Commit**
  ```bash
  git add src/features/landing/ src/features/subscriptions/ src/shared/i18n/ tests/unit/pricing-disclosure-and-i18n.test.tsx
  git commit -m "fix(pricing,landing): disclose 15% VAT, fix 2-month savings copy, add fr checkout, and clean footer targets"
  ```

---

### Task 2: Localize & RTL/LTR-Enable Secondary Auth Pages & Legal/Features Marketing Routes

**Files:**
- Modify: `src/app/(auth)/forgot-password/page.tsx`, `src/app/(auth)/reset-password/page.tsx`, `src/app/(auth)/verify-email/page.tsx`
- Modify: `src/app/privacy/page.tsx`, `src/app/terms/page.tsx`, `src/app/security/page.tsx`
- Modify: `src/app/features/page.tsx`, `src/features/landing/components/FeaturesHero.tsx`, `FeaturesDetailGrid.tsx`, `AlternativeComparison.tsx`, `src/features/landing/constants/features-data.ts`
- Modify: `src/shared/i18n/dictionaries/` (modular slices `<= 250` lines each covering `ar`, `en`, `fr`)
- Test: `tests/unit/auth-and-marketing-pages-i18n.test.tsx`, `tests/unit/i18n.test.ts`

**Interfaces:**
- Produces: full `ar`/`en`/`fr` translations, `dir={direction}`, and logical Tailwind classes (`ps-`, `pe-`, `rtl:rotate-180`) on `/forgot-password`, `/reset-password`, `/verify-email`, `/privacy`, `/terms`, `/security`, and `/features`.

- [ ] **Step 1: Write failing multi-locale tests**
  - Render `/forgot-password`, `/reset-password`, `/verify-email`, `/privacy`, `/terms`, `/security`, and `/features` under `locale === "en"` and `locale === "fr"` and assert `dir="ltr"` and zero Arabic characters in output.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/auth-and-marketing-pages-i18n.test.tsx`
  Expected: FAIL (`dir="rtl"`, Arabic text rendered in `en`/`fr`).

- [ ] **Step 3: Implement localization & logical CSS across secondary auth & marketing pages**
  - Extract client sub-views where Server Component pages export `metadata` (`<= 250` lines/file), wire `useTranslation()`, convert `pr-2`/`text-right`/`dir="rtl"` to logical equivalents, and keep dictionary key parity (`tests/unit/i18n.test.ts`).

- [ ] **Step 4: Run verification**
  Run: `npx tsc --noEmit && npx vitest run tests/unit/auth-and-marketing-pages-i18n.test.tsx tests/unit/i18n.test.ts tests/unit/i18n-rtl-components.test.tsx`
  Expected: PASS (`0` errors, all files `<= 250` lines).

- [ ] **Step 5: Commit**
  ```bash
  git add src/app/\(auth\)/ src/app/privacy/ src/app/terms/ src/app/security/ src/app/features/ src/features/landing/ src/shared/i18n/ tests/unit/auth-and-marketing-pages-i18n.test.tsx
  git commit -m "feat(i18n): localize secondary auth pages, legal docs, and /features across ar/en/fr"
  ```

---

### Task 3: Localize Public Portals (`/library`, `/certificates`, `/media-kit`, `/learn`, `/bookings`) & Bio Subcomponents + Modal A11y

**Files:**
- Modify: `src/app/(public)/library/page.tsx`, `src/app/(public)/certificates/[code]/page.tsx`, `src/app/(public)/[username]/media-kit/page.tsx`, `src/features/bio/components/MediaKitInquiryForm.tsx`
- Modify: `src/features/appointments/components/ClientBookingPortal.tsx`, `ClientBookingSummaryCard.tsx`
- Modify: `src/features/courses/components/CoursePortalView.tsx`, `CourseCertificateModal.tsx`, `LessonQuizPanel.tsx`
- Modify: `src/features/bio/components/BioOwnerBar.tsx`, `BioPageContent.tsx`, `ProfileCard.tsx`, `ProfileBadgeRenderer.tsx`, `SocialIconsRow.tsx`, `BioLinksDeck.tsx`, `LinkButton.tsx`, `BentoLinkCard.tsx`, `LinkGateModal.tsx`, `QrShareModal.tsx`, `ReportModal.tsx`, `BioNewsletterCard.tsx`, `BioDigitalStoreCard.tsx`, `BioStoreCategoryTabs.tsx`, `BioStoreProductCard.tsx`, `BioProductCheckoutForm.tsx`, `BioStoreReceiptBanner.tsx`, `BioGatedMediaCard.tsx`, `ProductReviewsModal.tsx`, `BioAiAgentWidget.tsx`
- Modify: `src/features/bio/components/booking/BioBookingCard.tsx`, `BookingServiceStep.tsx`, `BookingDateSlotStep.tsx`, `BookingClientForm.tsx`, `BookingConfirmationStep.tsx`
- Modify: `src/features/nfc-card/components/NfcOrderModal.tsx` (`role="dialog"`, `aria-modal`, `aria-labelledby`, `useEscapeKey`)
- Test: `tests/unit/public-portals-and-bio-i18n.test.tsx`

**Interfaces:**
- Consumes: `useEscapeKey` from `@/features/bio/utils/modal-a11y`; `useTranslation()` dictionaries.
- Produces: complete `ar`/`en`/`fr` support, locale-formatted dates (`toLocaleDateString(locale)` instead of hardcoded `"ar-SA"`), logical directional CSS (`start`/`end`/`ps`/`pe`), and full dialog accessibility (`role="dialog"`, `aria-modal="true"`, `aria-labelledby`, Escape key) across all public modals.

- [ ] **Step 1: Write failing public portal i18n & modal a11y tests**
  - Test `CoursePortalView`, `CourseCertificateModal`, `ClientBookingPortal`, `QrShareModal`, `ReportModal`, `BioStoreCategoryTabs`, `BioBookingCard`, `BioAiAgentWidget`, and `LinkButton` render `dir="ltr"` with zero Arabic characters in `locale === "en"`.
  - Test `NfcOrderModal`, `ProductReviewsModal`, `CourseCertificateModal`, and `LinkGateModal` expose `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, and Escape close behavior.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/public-portals-and-bio-i18n.test.tsx`
  Expected: FAIL (`dir="rtl"`, Arabic strings, missing dialog roles).

- [ ] **Step 3: Implement public portal & bio i18n/RTL + modal a11y fixes**
  - Refactor each file cleanly (`<= 250` lines), replace `ar-SA` with dynamic locale formatting, swap physical CSS (`left-5`, `right-3`, `pr-8`, `pl-3`, `text-right`) for logical classes, wire `useEscapeKey` on all remaining modals, and update `ar`/`en`/`fr` dictionary slices.

- [ ] **Step 4: Run verification**
  Run: `npx tsc --noEmit && npx vitest run tests/unit/public-portals-and-bio-i18n.test.tsx tests/unit/ux-modals-a11y.test.tsx tests/unit/courses-lms.test.ts tests/unit/bio-theme-isolation.test.tsx tests/unit/i18n.test.ts`
  Expected: PASS (`0` errors, all files `<= 250` lines).

- [ ] **Step 5: Commit**
  ```bash
  git add src/app/\(public\)/ src/features/bio/ src/features/courses/ src/features/appointments/ src/features/nfc-card/components/NfcOrderModal.tsx src/shared/i18n/ tests/unit/public-portals-and-bio-i18n.test.tsx
  git commit -m "feat(bio,portals,a11y): complete public/bio i18n, RTL/LTR logical CSS, and modal dialog accessibility"
  ```

---

### Task 4: Server-Side Admin Users Search, Full Creator Dashboard & Admin i18n/RTL, Non-Blocking Confirmations

**Files:**
- Modify: `src/features/admin/hooks/useAdminConsole.ts`, `src/app/(admin)/admin/page.tsx`, `src/features/admin/components/AdminSidebar.tsx`, `AdminUsersTab.tsx`, `AdminUserRow.tsx`, and remaining Admin tabs (`Analytics`, `AuthProviders`, `Settings`, `Reports`, `Sessions`, `Bookings`, `Notifications`, `Newsletter`, `Links`, `Financials`, `NFC`)
- Modify: Creator Dashboard feature UIs (`DashboardSummaryStrip`, `links/`, `appearance/`, `analytics/`, `settings/`, `crm/`, `affiliate/`, `nfc-card/`, `products/` / `StoreAndOrdersStudio`, `newsletter/`, `appointments/`) + replace `window.confirm()` / `prompt()` with shared `<ConfirmActionModal />` in `src/shared/ui/ConfirmActionModal.tsx` (`<= 90` lines)
- Modify: `src/shared/ui/AppButton.tsx` (remove forced `font-cairo` override)
- Test: `tests/unit/admin-server-search-and-i18n.test.tsx`, `tests/unit/dashboard-features-i18n.test.tsx`

**Interfaces:**
- Produces: `ConfirmActionModal` reusable accessible confirmation modal (`role="dialog"`, `Escape`, localized confirm/cancel); server-driven `search`/`status` params in `useAdminConsole` (`/api/admin/users?page=...&pageSize=50&search=...&status=...`) updating `users` and `usersPagination`.

- [ ] **Step 1: Write failing tests**
  - Test `useAdminConsole` + `AdminUsersTab` debounces/passes `search` and `status` query params to `/api/admin/users` (resetting to `page=1`) instead of filtering only 50 local rows.
  - Test Admin console page & sidebar respect `locale === "en"` (`dir="ltr"`, `<LanguageSwitcher />`, localized tabs) and Dashboard summary/links/settings/analytics components render `en`/`fr` cleanly without native `confirm()`/`prompt()`.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/admin-server-search-and-i18n.test.tsx tests/unit/dashboard-features-i18n.test.tsx`
  Expected: FAIL (`dir="rtl"`, Arabic UI in `en`, local-only filter, native `confirm`).

- [ ] **Step 3: Implement server-side admin search, shared ConfirmActionModal & full Dashboard/Admin i18n**
  - Build `src/shared/ui/ConfirmActionModal.tsx`, remove `font-cairo` from `AppButton.tsx`, wire server-side `search` & `status` pagination into `useAdminConsole.ts` + `AdminUsersTab.tsx`, and apply `useTranslation()` + logical Tailwind utilities across Dashboard feature tabs and `/admin` cleanly (`<= 250` lines/file).

- [ ] **Step 4: Run verification**
  Run: `npx tsc --noEmit && npx vitest run tests/unit/admin-server-search-and-i18n.test.tsx tests/unit/dashboard-features-i18n.test.tsx tests/unit/admin-dashboard-visibility.test.tsx tests/unit/plan3-final-fix-wave.test.tsx tests/unit/i18n.test.ts`
  Expected: PASS (`0` errors, all files `<= 250` lines).

- [ ] **Step 5: Commit**
  ```bash
  git add src/shared/ui/ src/shared/i18n/ src/app/\(admin\)/ src/app/\(dashboard\)/ src/features/admin/ src/features/dashboard/ src/features/links/ src/features/appearance/ src/features/analytics/ src/features/settings/ src/features/crm/ src/features/affiliate/ src/features/nfc-card/ tests/unit/admin-server-search-and-i18n.test.tsx tests/unit/dashboard-features-i18n.test.tsx
  git commit -m "feat(admin,dashboard,i18n): add server-side admin user search, accessible confirm modal, and full dashboard/admin i18n"
  ```

---

### Task 5: Split Client/Server Barrels, Fix Remaining Security/Hygiene Minor Issues & Clear All `eslint` Warnings

**Files:**
- Modify: `src/shared/index.ts`, `src/features/subscriptions/index.ts`, `src/features/appointments/index.ts`, `src/features/bio/index.ts` (split or create `server.ts` / `client.ts` entrypoints so root barrels never leak `server/*`/`db`/`crypto` into client bundles!)
- Modify: `src/app/(dashboard)/dashboard/appearance/page.tsx:82-99` (resolve `react-hooks/exhaustive-deps` on `saveProfile`)
- Modify: `src/features/courses/server/membership-renewal.service.ts:32` (apply `escapeHtml(courseTitle)`), `src/features/subscriptions/server/subscription-checkout.helper.ts:114` (`crypto.randomUUID()`), `src/app/api/appointments/calendar/connect/route.ts:13-15` (`req.nextUrl.origin`)
- Modify: Files producing the `99` ESLint warnings across `src/` & `tests/` (clean unused vars/imports, redundant `eslint-disable` comments, `next/image` or targeted `<img>` hygiene where appropriate)
- Test: `tests/unit/barrel-isolation-and-hygiene.test.ts`

**Interfaces:**
- Produces: clean client-safe root exports + `@/features/*/server` explicit server imports; `0` ESLint errors **and** `0` warnings (`npm run lint -- --max-warnings 0`).

- [ ] **Step 1: Write failing architecture & security hygiene tests**
  - Test that client-imported barrels (`src/shared/index.ts`, `src/features/subscriptions/index.ts`, `src/features/appointments/index.ts`, `src/features/bio/index.ts`) do not re-export `@/shared/db` or `server/*` modules, and verify `buildMembershipRenewalEmail` escapes HTML metacharacters in `courseTitle`.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/barrel-isolation-and-hygiene.test.ts`
  Expected: FAIL (barrels re-export server files; raw `${courseTitle}` unescaped).

- [ ] **Step 3: Separate barrels & eliminate ESLint warnings cleanly**
  - Move server re-exports from client/shared barrels into dedicated `./server.ts` files and update imports across `src/` and `tests/`.
  - Resolve `useEffect` dependency warning in `appearance/page.tsx`, escape `courseTitle`, switch `clientReferenceId` to `crypto.randomUUID()`, normalize OAuth connect `redirectUri` via `req.nextUrl.origin`, and resolve remaining ESLint warnings cleanly.

- [ ] **Step 4: Run verification**
  Run: `npm run lint -- --max-warnings 0 && npx tsc --noEmit && npx vitest run tests/unit/barrel-isolation-and-hygiene.test.ts`
  Expected: PASS (`0` errors, `0` warnings).

- [ ] **Step 5: Commit**
  ```bash
  git add src/ tests/
  git commit -m "refactor(arch,lint): isolate client/server barrels, harden hygiene, and achieve zero eslint warnings"
  ```

---

### Task 6: Repair Stale Integration Tests, Add CI Lint/Unit Gates, Configure `prisma.config.ts` & Refresh Docs

**Files:**
- Modify/Move: `tests/integration/persistent-nav-auth.test.ts` -> update to test current server-verified session/skeleton behavior (`useCurrentUser` never uses `localStorage` auth cache) cleanly under `tests/unit/`!
- Modify/Move: `tests/integration/landing-stitch-9-exact.test.ts` -> repair `SessionProvider` mock & current copy assertions cleanly under `tests/unit/`!
- Modify: `.github/workflows/ci.yml` (add `npm run lint -- --max-warnings 0` and separate `npm run test:unit` before live-DB `npm run test:integration`)
- Create: `prisma.config.ts` (replacing deprecated `package.json#prisma` seed config) & remove `prisma` key from `package.json`
- Modify: `docs/VERCEL_DEPLOYMENT.md`, `README.md` (fix `src/shared/lib/storage.ts` path, updated test/font counts, and documented env vars)

**Interfaces:**
- Produces: 100% green CI workflow (lint + typecheck + unit + DB integration + build), modernized Prisma 7-ready seed config, and accurate project documentation.

- [ ] **Step 1: Verify stale test failures before fixing**
  Run: `npx vitest run tests/integration/persistent-nav-auth.test.ts tests/integration/landing-stitch-9-exact.test.ts`
  Expected: FAIL (asserting deleted `localStorage` auth cache and missing `<SessionProvider />` mock).

- [ ] **Step 2: Rewrite & relocate pure markup tests cleanly to `tests/unit/`**
  - Update `persistent-nav-auth.test.ts` to assert `useCurrentUser` security invariant (`getCachedAuthUser()` returns `null` / loading skeleton hides stale spoofable state), and update `landing-stitch-9-exact.test.ts` with mocked `next-auth/react` + current verified `landing-ar` copy (`"احجز الآن"` etc.). Move both into `tests/unit/`.

- [ ] **Step 3: Update CI workflow, Prisma config & docs**
  - Add `npm run lint -- --max-warnings 0`, `npm run test:unit`, and `npm run test:integration` to `.github/workflows/ci.yml`.
  - Add `prisma.config.ts` and remove deprecated `package.json#prisma` config (`npx prisma db seed` / `prisma validate` clean).
  - Update `docs/VERCEL_DEPLOYMENT.md` (`src/shared/lib/storage.ts`, required production env vars) and `README.md`.

- [ ] **Step 4: Run full offline verification suite**
  Run: `find src -type f \( -name '*.ts' -o -name '*.tsx' \) -print0 | xargs -0 wc -l | awk '$1 > 250 && $2 != "total" && $2 != "الإجمالي" {print}' && npx prisma validate && npx tsc --noEmit && npm run lint -- --max-warnings 0 && npm run test:unit && NODE_OPTIONS="--dns-result-order=ipv4first --max-old-space-size=4096" npm run build`
  Expected: `0` files > 250 lines, `0` errors, `0` warnings, all unit tests pass, `next build` exits `0`.

- [ ] **Step 5: Commit**
  ```bash
  git add tests/ .github/workflows/ci.yml prisma.config.ts package.json docs/VERCEL_DEPLOYMENT.md README.md
  git commit -m "chore(ci,tests,docs): repair stale UI specs, add CI lint/unit gates, migrate prisma config, and update docs"
  ```
