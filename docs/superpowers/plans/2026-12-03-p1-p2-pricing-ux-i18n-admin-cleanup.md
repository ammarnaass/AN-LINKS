# P1/P2 Pricing, UX/i18n, Admin Analytics & Architecture Cleanup Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Unify subscription pricing & 15% VAT across all entrypoints, restore all 5 Arabic fonts via `next/font/google`, fix broken navigation/UX/i18n collisions, connect Admin analytics to live database invoices/subscriptions, consolidate redundant Admin financial tabs, and clean up ESLint, test isolation, and legacy file shims.

**Architecture:** Establish DB `SubscriptionPlan` + `PlanPrice` + `PaymentGateway` as the single source of truth for pricing UIs; replace static `AdminAnalyticsTab` zeros with real Prisma aggregations; remove redundant wrapper components; configure ESLint and separate DB integration tests from pure unit tests.

**Tech Stack:** Next.js 15 App Router, `next/font/google`, Tailwind CSS, React 19, Prisma ORM, ESLint 9 (`eslint-config-next`), Vitest.

**Spec:** [`system_audit_report.md`](file:///home/ammar/.gemini/antigravity/brain/cb88b226-9a51-4538-a1bd-ae0b983c2ab3/system_audit_report.md)

---

## Global Constraints

- Every `.ts`/`.tsx` file created or edited must stay $\le 250$ lines.
- All UI modifications must support both `dir="rtl"` and `dir="ltr"` via logical Tailwind classes (`ps-`, `pe-`, `ms-`, `me-`, `start-`, `end-`) and `useTranslation()`.
- `npm run lint`, `npx tsc --noEmit`, `npm run build`, and pure unit tests (with no live remote DB dependency) must all pass cleanly.

## Review Focus

1. **Pricing & 15% VAT parity:** Pro and Agency monthly/yearly totals must match identically across `/`, `/pricing`, `SubscriptionCheckoutModal`, `/checkout`, and `POST /api/subscriptions/checkout`.
2. **Inner-page navigation:** Every link in `LandingHeader` and `LandingFooter` must navigate cleanly from `/pricing`, `/features`, `/privacy`, `/terms`, and `/security`.
3. **Font variables:** Selecting `Cairo`, `Tajawal`, `IBM Plex Sans Arabic`, `Almarai`, or `Readex Pro` in `FontPicker` must apply a loaded font family via `--font-*` CSS variables.
4. **Admin revenue truth:** `AdminAnalyticsTab` must reflect actual `FinancialInvoice` and `UserSubscription` rows, never hardcoded zeros or empty `statefulTransactions`.
5. **CI/Test reliability:** `npm run lint` must run non-interactively, and pure unit tests must not fail when `db.prisma.io` is unreachable.

---

### Task 1: Unify Subscription Pricing, 15% VAT & Live Plan Lookup Across `/`, `/pricing`, and `/checkout`

**Files:**
- Modify: `src/features/landing/constants/i18n/landing-pricing-tiers.ts`
- Modify: `src/features/landing/constants/pricing-plans.ts`
- Modify: `src/features/landing/components/SubscriptionCheckoutModal.tsx`
- Modify: `src/app/checkout/page.tsx` (split into `src/features/subscriptions/components/CheckoutPageClient.tsx` + helpers to stay $\le 250$ lines)
- Modify: `src/features/landing/constants/i18n/landing-ar.ts:125`, `landing-en.ts:125` (fix Free-plan 5-link contradiction in FAQ)
- Test: `tests/unit/subscription-checkout-and-header-badge.test.tsx`

- [ ] **Step 1: Write failing parity tests**
  - Verify `SubscriptionCheckoutModal` and `CheckoutPageClient` both include 15% VAT calculation, validate coupons via `/api/subscriptions/validate-coupon`, and parse `SubscriptionPlan.prices` (`PlanPrice[]`) from `/api/subscriptions/plans` rather than reading non-existent `priceMonthlyUSD`.
  - Verify Free tier FAQ matches the 5-link limit.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/subscription-checkout-and-header-badge.test.tsx`

- [ ] **Step 3: Implement unified pricing & VAT helper (`src/features/subscriptions/utils/pricing-calculator.ts` $\le 100$ lines) and update UI components**
  - Route `/pricing` paid plan selection straight to `/checkout?plan=...&cycle=...` OR share the exact `CheckoutOrderSummary` & coupon validation logic inside `SubscriptionCheckoutModal`.
  - Align `landing-pricing-tiers.ts` and `pricing-plans.ts` numbers with seeded `SubscriptionPlan` prices.

- [ ] **Step 4: Run test to verify pass**
  Run: `npx vitest run tests/unit/subscription-checkout-and-header-badge.test.tsx`
  Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/features/landing/ src/features/subscriptions/ src/app/checkout/page.tsx tests/unit/subscription-checkout-and-header-badge.test.tsx
  git commit -m "fix(pricing): unify plan prices, 15% VAT, and live PlanPrice parsing across /, /pricing, and /checkout"
  ```

---

### Task 2: Restore All 5 Arabic Fonts via `next/font/google`

**Files:**
- Modify: `src/app/layout.tsx:70-82`
- Verify: `tailwind.config.ts:43-50`, `src/features/appearance/components/FontPicker.tsx`
- Test: `tests/unit/design-system.test.ts`

- [ ] **Step 1: Add test checking `layout.tsx` imports `Cairo`, `Tajawal`, `IBM_Plex_Sans_Arabic`, `Almarai`, and `Readex_Pro` from `next/font/google` and binds all five `--font-*` CSS variables**

- [ ] **Step 2: Replace external Google Fonts `<link>` tags in `src/app/layout.tsx` with `next/font/google` instances and apply `.variable` classes on `<html>`**

- [ ] **Step 3: Run build & design-system test**
  Run: `npx vitest run tests/unit/design-system.test.ts && npm run build`
  Expected: PASS.

- [ ] **Step 4: Commit**
  ```bash
  git add src/app/layout.tsx tests/unit/design-system.test.ts
  git commit -m "fix(fonts): load all 5 Arabic fonts with next/font/google CSS variables"
  ```

---

### Task 3: Fix Broken Inner-Page Anchors, Dead Footer Links & Overlapping Floating Overlays

**Files:**
- Modify: `src/features/landing/components/LandingHeader.tsx:26-40`
- Modify: `src/features/landing/components/LandingMobileDrawer.tsx:48-54`
- Modify: `src/features/landing/components/LandingFooter.tsx:95-132`
- Modify: `src/features/landing/components/FeaturesDetailGrid.tsx:40-50`
- Modify: `src/shared/ui/CookieConsentBanner.tsx:40`, `src/shared/ui/PwaInstallPrompt.tsx:77`
- Test: `tests/unit/landing-mobile-drawer.test.tsx`, `tests/unit/cookie-consent-newsletter.test.ts`

- [ ] **Step 1: Write failing tests**
  - Verify `LandingHeader` / `LandingMobileDrawer` / `LandingFooter` prefix section anchors with `/` (`/#features`, `/#live-demos`, `/#pricing`, `/#faq`) and contain zero `href="#"` placeholders.
  - Verify `PwaInstallPrompt` and `CookieConsentBanner` do not collide in the same fixed corner simultaneously (suppress `PwaInstallPrompt` while `CookieConsentBanner` is visible or offset its position).

- [ ] **Step 2: Implement fixes across Header, Drawer, Footer, FeaturesDetailGrid, and Banners**

- [ ] **Step 3: Run tests**
  Run: `npx vitest run tests/unit/landing-mobile-drawer.test.tsx tests/unit/cookie-consent-newsletter.test.ts`
  Expected: PASS.

- [ ] **Step 4: Commit**
  ```bash
  git add src/features/landing/components/ src/shared/ui/CookieConsentBanner.tsx src/shared/ui/PwaInstallPrompt.tsx tests/unit/landing-mobile-drawer.test.tsx tests/unit/cookie-consent-newsletter.test.ts
  git commit -m "fix(nav,ui): fix root-relative anchors, remove dead # links, and prevent banner overlap"
  ```

---

### Task 4: Fix Public Portal, Branding Quota, 404 & Modal Accessibility Bugs

**Files:**
- Modify: `src/features/courses/components/CoursePlayerPortal.tsx:22-35,140-160`
- Modify: `src/app/not-found.tsx`
- Modify: `src/features/bio/components/BioFooter.tsx`, `src/features/bio/components/BioPageContent.tsx`
- Modify: `src/features/bio/components/profile/ProfileBars.tsx`
- Modify: `src/features/bio/components/QrShareModal.tsx`, `src/features/bio/components/ReportModal.tsx`, `src/features/landing/components/FaqSection.tsx`, `src/features/landing/components/PricingFaq.tsx`
- Test: `tests/unit/courses-lms.test.ts`, `tests/unit/bio-theme-isolation.test.tsx`

- [ ] **Step 1: Write failing tests**
  - Verify `CoursePlayerPortal` renders lesson content/completion for `hasAccess === true` even without `videoUrl`, and displays a retry error state when fetch fails.
  - Verify `BioFooter` hides platform watermark when `allowRemoveBranding` is true on creator's active plan.
  - Verify `QrShareModal` and `ReportModal` include `role="dialog"`, `aria-modal="true"`, Escape handling, and `FaqSection`/`PricingFaq` include `aria-expanded`.
  - Verify `ProfileActionBar` distinguishes QR modal vs native Web Share / copy action instead of opening the exact same modal twice, and `not-found.tsx` uses dark-first theme tokens (`bg-surface`, `text-on-surface`).

- [ ] **Step 2: Implement fixes and verify tests pass**
  Run: `npx vitest run tests/unit/courses-lms.test.ts tests/unit/bio-theme-isolation.test.tsx`

- [ ] **Step 3: Commit**
  ```bash
  git add src/features/courses/components/CoursePlayerPortal.tsx src/app/not-found.tsx src/features/bio/ src/features/landing/components/FaqSection.tsx src/features/landing/components/PricingFaq.tsx tests/unit/courses-lms.test.ts tests/unit/bio-theme-isolation.test.tsx
  git commit -m "fix(ux,a11y): fix text-lesson gating, dark 404, branding quota, and dialog/accordion a11y"
  ```

---

### Task 5: Wire Live Admin Analytics & Consolidate Redundant Admin Financial Tabs

**Files:**
- Modify: `src/features/admin/services/admin.service.ts:306-391` (split into `admin-analytics.service.ts` + `admin-users.service.ts` to keep $\le 250$ lines)
- Modify: `src/features/admin/services/admin.defaults.ts` (remove `statefulTransactions`, static `DEFAULT_GATEWAYS`, and `pricing`)
- Modify: `src/features/admin/components/payments/AdminFinancialsContainer.tsx`, `AdminSubscriptionsContainer.tsx`, `src/app/(admin)/admin/page.tsx`
- Delete orphaned wrappers once imports migrated: `AdminNavTabs.tsx`, `AdminStatCards.tsx`, `AdminPlansTab.tsx` (or wire `"plans"` properly)
- Modify: `src/features/admin/components/payments/tabs/PlanQuotasSubTab.tsx` (add `allowOutgoingWebhooks` and `allowAiCopilot`)
- Test: `tests/unit/admin-enterprise-suite.test.ts` (or targeted admin analytics unit test)

- [ ] **Step 1: Write failing unit test for `getPlatformAnalyticsData()`**
  - Mock `prisma.financialInvoice.aggregate` / `groupBy`, `prisma.userSubscription.count`, and `prisma.dailyProfileStat.groupBy` to confirm `mrr`, `proSubscribersCount`, `chartData.revenue`, `chartData.users`, and `topCreators.viewsCount` reflect real DB records instead of hardcoded zeros.

- [ ] **Step 2: Implement `getPlatformAnalyticsData()` in `src/features/admin/server/admin-analytics.service.ts` ($\le 180$ lines) and add pagination to `getAdminUsersList()`**

- [ ] **Step 3: Consolidate redundant Admin financial/subscription tabs so each sidebar entry loads only its slice and `AdminPlansTab` is not orphaned**

- [ ] **Step 4: Run tests & `tsc --noEmit`**
  Run: `npx tsc --noEmit && npx vitest run tests/unit/market-readiness-closure.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/features/admin/ src/app/\(admin\)/admin/page.tsx
  git commit -m "feat(admin): wire platform analytics to live DB invoices/subscriptions and consolidate financial tabs"
  ```

---

### Task 6: Complete `i18n` & Logical `RTL/LTR` Support Across Auth, Dashboard & Bio Components

**Files:**
- Modify: `src/shared/ui/AppInput.tsx`, `src/features/auth/components/UserNavDropdown.tsx`, `src/features/dashboard/components/DashboardPlanBadge.tsx`
- Modify: `src/features/bio/components/BioFooter.tsx`, `src/features/bio/components/profile/ProfileBars.tsx`, `src/features/links/components/DashboardHeader.tsx`
- Modify: `src/app/(auth)/layout.tsx`, `src/features/auth/components/LoginForm.tsx`, `src/features/auth/components/RegisterForm.tsx`
- Modify: `src/features/dashboard/components/DashboardShell.tsx`, `DashboardSidebarNav.tsx`
- Modify: `src/shared/i18n/dictionaries/ar.ts`, `en.ts`, `fr.ts`
- Test: `tests/unit/i18n.test.ts`, `tests/unit/landing-i18n.test.ts`

- [ ] **Step 1: Write failing i18n parity tests verifying no hardcoded `dir="rtl"` or mixed English/Arabic strings when `locale === "en"` in `AppInput`, `DashboardHeader`, and `BioFooter`**

- [ ] **Step 2: Replace physical `right-*`/`left-*`/`pr-*`/`pl-*` and `dir="rtl"` overrides with `start-*`/`end-*`/`ps-*`/`pe-*` and dynamic `dir={dir}` from `useTranslation()`, wiring auth/dashboard/bio labels to dictionary keys and exposing `<LanguageSwitcher />` in Auth & Dashboard headers**

- [ ] **Step 3: Run i18n tests**
  Run: `npx vitest run tests/unit/i18n.test.ts tests/unit/landing-i18n.test.ts`
  Expected: PASS.

- [ ] **Step 4: Commit**
  ```bash
  git add src/shared/ src/features/auth/ src/features/dashboard/ src/features/bio/ src/features/links/ src/app/\(auth\)/layout.tsx tests/unit/i18n.test.ts tests/unit/landing-i18n.test.ts
  git commit -m "feat(i18n): remove forced dir=rtl and complete translation/logical CSS support"
  ```

---

### Task 7: Configure ESLint, Separate DB Integration Tests & Remove Legacy Shims

**Files:**
- Modify: `package.json` (add `eslint`, `eslint-config-next`, `test:unit`, `test:integration` scripts)
- Create: `eslint.config.mjs`
- Move DB-dependent test files from `tests/unit/` into `tests/integration/` (or tag via `vitest.config.ts` / separate config)
- Refactor & delete legacy re-export shims: `src/components/**` (15 files) and `src/lib/**` (moving `rate-limiter.ts` to `src/shared/lib/rate-limiter.ts`), plus fix client->server import in `BioDigitalStoreCard.tsx` (move pure formatting helpers to `src/features/scarcity/utils/`)
- Split remaining >250-line files (`api/links/route.ts`, `api/profile/route.ts`, `checkout/page.tsx`, `BioDigitalStoreCard.tsx`, `LinkCardItem.tsx`, `PreviewContext.tsx`, `AdminUsersTab.tsx`)

- [ ] **Step 1: Add ESLint config (`eslint.config.mjs`) + `eslint` & `eslint-config-next` devDependencies and run `npm run lint`**

- [ ] **Step 2: Move pure geo-pricing formatter out of `src/features/scarcity/server/geo-pricing.service.ts` into `src/features/scarcity/utils/geo-pricing.utils.ts` and update `BioDigitalStoreCard.tsx`**

- [ ] **Step 3: Migrate `@/components/*` & `@/lib/*` imports to `@/features/*` / `@/shared/*`, delete legacy shims, and verify line counts (`wc -l src/**/*.{ts,tsx} <= 250`)**

- [ ] **Step 4: Separate pure unit tests (`npm run test:unit`) from DB integration tests (`npm run test:integration`) and verify `npm run test:unit`, `npm run lint`, `npx tsc --noEmit`, and `npm run build` all pass**

- [ ] **Step 5: Commit**
  ```bash
  git add -A
  git commit -m "chore(arch): configure eslint, remove legacy shims, enforce 250-line cap, and separate integration tests"
  ```
