# Site-Wide Official Base Currency, Global User Currency Selector & Analytics Hygiene

* **Author:** Ammar
* **Status:** Implemented
* **Date:** 2026-12-16

--------------------------------------------------------------------------------

## Overview

AN LINKS already persists `CurrencyConfig.isBaseCurrency` in PostgreSQL and provides FX conversion helpers in `src/shared/lib/money/` and `src/shared/server/currency-catalog.server.ts`. However, switching the official base currency to `USD` (`$`) or any other currency does not propagate consistently across public pricing, visitor storefronts, NFC card ordering, creator dashboards, CRM, payouts, or Admin UI screens. Visitors also lack a persistent site-wide currency selector, and the Operator & Admin Dashboard Overview (`AdminAnalyticsTab`) surfaces seeded/sandbox test records alongside hardcoded `"SAR"` / `"ر.س"` currency labels and misleading zero-baseline growth percentages.

This design establishes three coordinated guarantees:
1. **Authoritative Official Base Currency**: Switching `isBaseCurrency = true` (e.g., `USD $`) immediately becomes the default currency across all public pages, backend pricing calculations, NFC ordering, creator dashboards, and Admin consoles, with zero hardcoded `"SAR"` overrides.
2. **Persistent Global User Currency Selection**: Visitors and signed-in users can pick any active platform currency via a unified selector (`<UserCurrencyProvider>` + HTTP cookie `anlinks_currency` + cross-tab `localStorage` + `User.preferredCurrency`), with tamper-proof server conversion and gateway-aware checkout routing.
3. **Production-Pure Admin & Operator Analytics**: Exclude sandbox invoices/subscriptions (`isSandbox`) and seeded demo traffic (`isSeeded`) from Admin Overview KPIs by default, render all revenues in live `reportingCurrency`, fix zero-baseline MRR growth spikes (`+100%`), and provide an idempotent cleanup/backfill script for existing databases.

## The Problem

1. **Country Auto-Detection Overrides Official Base Currency**: `/api/subscriptions/plans` (`route.ts`) falls back missing CDN geo-headers to `"SA"`, and `fetchActivePlansAndCurrenciesForCountry` (`public-plans.service.ts`) + `detectVisitorCurrency` (`currency-detector.service.ts`) match `autoDetectCountries` (`SAR`) before checking `catalog.baseCurrency`. Setting `USD` as official base currency therefore still serves `SAR` in local/proxied environments.
2. **Hardcoded `"SAR"` / `"ر.س"` Leakage Across Frontend & Backend**:
   * **Admin & CRM**: `AdminAnalyticsTab.tsx` (L144) hardcodes `t("admin.analytics.currencySar")` on the Top Creators leaderboard regardless of `data.reportingCurrency`; `GatewayCard.tsx` ignores `gw.feeFixedCurrency`; `PlanPricingCard.tsx` locks primary display to `"SAR"` and secondary to `"USD"`; `CrmSummaryGrid.tsx` renders `t("crm.currencyUnit")` (`ر.س`) over mixed-currency LTV sums (`audience-crm.service.ts`).
   * **Public Pricing & Storefront**: `pricing/page.tsx`, `pricing-card.utils.ts`, `usePricingBanner.ts`, `pricing-calculator.ts`, `useBioDigitalStore.ts`, and `BioStoreCategoryTabs.tsx` initialize `"SAR"` defaults, use static FX constants (`DEFAULT_CHECKOUT_CURRENCIES`, `GCC_EXCHANGE_RATES`), and restrict storefront tabs to 7 hardcoded codes.
   * **NFC & Dashboard & Payouts**: `NfcCarrierAndSummaryBox.tsx`, `NfcOrderModal.tsx`, `nfc-checkout.service.ts`, `nfc-fulfillment.service.ts`, `dashboard-summary.service.ts`, and `payout-balance.helper.ts` default to `"SAR"` / `"mada"` instead of `catalog.baseCurrency`.
3. **No Unified User Currency Preference**: Visitors cannot keep one chosen currency across `/` -> `/pricing` -> `/[username]` -> `/dashboard` -> `/checkout` because currency state is local per hook and overwritten on mount.
4. **Mock / Seeded / Sandbox Contamination in Operator Overview (`AdminAnalyticsTab`)**: `FinancialInvoice` and `UserSubscription` have no `isSandbox` column, so test-gateway activations inflate MRR and charts; meanwhile `seed.ts`, `seed-fathi.ts`, and `seed-creators.ts` insert synthetic 14-day `DailyProfileStat` (900–3,300+ views/day), `DailyLinkStat`, and demo users aggregated into production KPIs without an `isSeeded` filter, and `prevMrr === 0 && mrr > 0` reports `+100%` MRR growth.

## Goals

* Propagate any active `CurrencyConfig` marked `isBaseCurrency = true` (such as `USD $`) consistently across SSR pages, API responses, plans, NFC card & shipping pricing, Bio Storefront, creator payouts/dashboard, CRM, and Admin screens.
* Provide a global `<CurrencySwitcher />` powered by `<UserCurrencyProvider>` synced via `anlinks_currency` HTTP cookie (zero SSR flicker), `localStorage`, and `User.preferredCurrency` (`POST /api/currencies/select`), with gateway-aware routing and server-computed checkout amounts.
* Keep Admin Overview (`AdminAnalyticsTab`) and Financial Overview anchored strictly to `reportingCurrency` (`catalog.baseCurrency`) with live currency formatting (no `currencySar`), remove synthetic/sandbox pollution via `isSandbox` / `isSeeded` filters + cleanup script + optional admin toggle, and replace the `+100%` zero-baseline MRR spike with `null` (`"—"`).

## Non-Goals

* Modifying Saudi ZATCA Phase 1 legal TLV Tags 4–5 requirement to encode VAT invoice totals in `"SAR"` when `ZATCA_VAT_NUMBER` is enabled (`zatca-tlv.ts`).
* Removing Saudi `SAR` + `SA` IBAN enforcement on the `SARIE_INSTANT` instant bank rail (`payouts.service.ts`).
* Authoring manual per-currency price overrides on every creator digital product or booking service (live catalog FX conversion handles multi-currency presentment).

## Open Questions

* **Question 1**: When switching the official base currency from `SAR` to `USD` (or `EUR`), should seeded platform catalog prices anchored in `SAR` (such as `BASE_CARD_PRICE = 99 SAR` and carrier shipping `28/32/18 SAR`, and creator payout `minWithdrawal = 50 SAR`) be stored explicitly alongside their reference base currency (`SAR`) and converted dynamically into `catalog.baseCurrency` (`USD`) via live DB FX rates, rather than keeping raw `99` as `$99`?
* **Question 2**: Should the cleanup script (`cleanup-seed-sandbox.ts`) support both a safe non-destructive mode (flagging known demo accounts/traffic `isSeeded: true` so existing production KPIs immediately show `0` fake traffic while admin login remains usable) and a `--purge-stats` option to delete synthetic `DailyProfileStat`/`DailyLinkStat` rows?

## Critical User Journeys (CUJs)

### CUJ 1: Admin Switches Official Currency to USD ($) and Observes Full-Site Propagation

* **Given**: `SAR` is initially marked `isBaseCurrency = true`, and a new visitor visits without a currency cookie.
* **When**: The Admin marks `USD` as `isBaseCurrency = true` in Admin Financials -> Currencies and reloads `/pricing`, `/[username]` Bio Store, `/dashboard/nfc-card`, and Admin Analytics / Gateways / Plans.
* **Then**: Every page immediately defaults to `USD ($)` without `SAR` country auto-detection overriding it; `AdminAnalyticsTab` displays MRR and Top Creators revenue in `USD`, `PlanPricingCard` leads with the `USD` plan price, `NfcOrderModal` displays converted `USD` card + carrier shipping totals, and `GatewayCard` displays each gateway's true `feeFixedCurrency`.

### CUJ 2: Visitor or Logged-In User Picks Their Own Currency Globally

* **Given**: Platform official currency is `USD ($)`.
* **When**: A visitor selects `EUR (€)` (or `SAR`) from the global currency switcher in the header/storefront, browses `/pricing` and `/[username]`, logs in, and opens Checkout or `/dashboard/settings` Payouts.
* **Then**: `anlinks_currency` cookie and `User.preferredCurrency` store `EUR`, page refreshes produce zero currency flicker, Bio Store and NFC Checkout present live converted prices in `EUR`, and checkout selects a gateway supporting `EUR` (or shows transparent conversion to the gateway's settlement currency while computing exact server amounts).

### CUJ 3: Clean Production Metrics in Operator & Admin Overview (`AdminAnalyticsTab`)

* **Given**: The database contains historical seeded demo views (`DailyProfileStat`/`DailyLinkStat` from `seed.ts`) and test-mode subscription invoices (`isTestMode: true`), plus zero real paid MRR last month and one real paid sub this month.
* **When**: The cleanup backfill runs and the Admin opens Admin Console -> Main Overview (`AdminAnalyticsTab`).
* **Then**: Seeded traffic and sandbox invoices are excluded by default (`isSeeded: false`, `isSandbox: false`), growth rate displays `"—"` instead of a misleading `+100%` spike, creator revenues display in `reportingCurrency` (`USD`), and an optional `"Show Test & Demo Data"` toggle lets QA inspect sandbox rows explicitly when needed.

## Technical Plan (Architecture)

### 1. System Currency Propagation & User Preference Flow

```text
  Admin Currency Config (DB)          User Selection / Persistence
  isBaseCurrency = true (e.g. USD)    Cookie: anlinks_currency + DB: User.preferredCurrency
               │                                           │
               └───────────────────┬───────────────────────┘
                                   ▼
                 resolveEffectiveCurrency(catalog, cookie, dbPref, headers)
                 Precedence: Active User Preference > Opt-in Geo > Base Currency
                                   │
         ┌─────────────────────────┼─────────────────────────┐
         ▼                         ▼                         ▼
   SSR RootLayout           Public & Creator UIs       Server Checkout & Payouts
   <UserCurrencyProvider>   - /pricing & Banner        - Subscription / Bio Store
   (zero SSR flicker;       - Bio Store tabs           - Bookings / NFC Card & Shipping
    global switcher pill)   - Dashboard / CRM / NFC    - Payout balance & min floor
                                                       (server-validated + gateway-aware)
```

* **Root Hydration Without Flicker (`app/layout.tsx`)**: On every SSR request, `RootLayout` reads `anlinks_currency` from `cookies()` (falling back to authenticated `User.preferredCurrency`, then `catalog.baseCurrency`) alongside `getActiveCurrencyCatalog()`, passing `initialCurrencyCode`, `initialBaseCurrency`, and active `PublicCurrencyDTO[]` directly into `<UserCurrencyProvider>` (sibling to `<I18nProvider>`).
* **Eliminating Silent `"SA"` -> `"SAR"` Country Overrides**: Remove `"SA"` default country fabrication from `src/app/api/subscriptions/plans/route.ts` and `currency-detector.service.ts`. Add `PlatformSetting.autoDetectVisitorCurrency Boolean @default(false)` so `autoDetectCountries` only overrides `catalog.baseCurrency` when a real CDN country header exists **and** the admin explicitly enabled automatic visitor currency detection (otherwise returning an optional `suggestedCurrency` hint).
* **Unified Client Currency API (`<UserCurrencyProvider>`)**: Exposes `{ activeCurrency, baseCurrency, currencies, setCurrency, convertPrice, formatPrice }`. Selecting a currency updates React context immediately, broadcasts across tabs via `localStorage`, and persists `anlinks_currency` HTTP cookie + `User.preferredCurrency` (when authenticated) via `POST /api/currencies/select`.
* **Gateway-Aware & Tamper-Proof Checkout**:
  * Checkout flows (`executeSubscriptionCheckout`, `executeBioStoreCheckout`, `submitNfcCardOrder`, `bookConsultation`) never accept client-calculated prices; all amounts convert server-side via `convertWithCatalog(...)`.
  * Client modals auto-select an enabled gateway supporting `activeCurrency.code` (instead of defaulting to `"mada"` when `activeCurrency !== "SAR"`). If the user explicitly picks a single-currency gateway (e.g., `mada` settling in `"SAR"` while viewing in `"USD"`), the UI shows the exact converted settlement amount (`~ $26.40 USD -> Charged as 99.00 SAR`) while preserving `presentmentCurrency` / `settlementCurrency` / `baseCurrency` audit snapshots on orders/invoices.
  * ZATCA Phase 1 legal SAR conversion remains strictly scoped inside `src/shared/lib/zatca-tlv.ts`, and `SARIE_INSTANT` keeps its Saudi `SAR` + `SA` IBAN business validation.

### 2. Platform Pricing Reference Anchors (`NFC`, `Shipping`, `Payouts`)

* Explicit platform service prices originally seeded as numeric Saudi Riyal figures (`BASE_CARD_PRICE = 99 SAR`, carrier costs `28 / 32 / 18 SAR`, and `minWithdrawal = 50 SAR`) are anchored in typed money constants `{ amount: 99, currency: "SAR" }` and exposed dynamically in `baseCurrency` and `activeCurrency` via `convertWithCatalog(...)` (`GET /api/nfc-card/orders` pricing payload + `computeBalanceWithDb`). That way, switching `isBaseCurrency` to `USD` shows `~$26.40` (at `3.75 SAR/USD`) rather than mislabeling `99` as `$99`.
* `AdminAnalyticsTab`, `GatewayCard`, `PlanPricingCard`, `CrmSummaryGrid`, `CrmCustomersTable`, and `dashboard-summary.service.ts` replace all `t("...currencySar")`, `t("crm.currencyUnit")`, `t("portals.nfcModal.currencyUnit")`, and hardcoded `"SAR"` text with live `formatMoney` / `resolveCurrencySymbol` over `baseCurrency` (for Admin/CRM ledger truth) or `activeCurrency`.
* `AudienceCustomer.totalSpent` records/aggregates in `catalog.baseCurrency` using the normalized `baseAmount` already computed on checkout/booking settlements, guaranteeing `CrmSummaryGrid` and `CrmCustomersTable` never sum mixed currencies into a false `SAR` label.

### 3. Admin & Operator Analytics Hygiene (`isSandbox` & `isSeeded`)

* **Schema Hygiene (`prisma/schema.prisma` + `0006_currency_pref_and_analytics_hygiene` migration)**:
  * `User`: `preferredCurrency String?`, `isSeeded Boolean @default(false)`
  * `PlatformSetting`: `autoDetectVisitorCurrency Boolean @default(false)`
  * `FinancialInvoice`: `isSandbox Boolean @default(false)` + composite index `@@index([status, isSandbox, createdAt])`
  * `UserSubscription`: `isSandbox Boolean @default(false)`
  * `DailyProfileStat` & `DailyLinkStat`: `isSeeded Boolean @default(false)`
* **Checkout Propagation**: `executeSubscriptionCheckout` persists `isSandbox: Boolean(gateway.isTestMode)` onto `FinancialInvoice` and propagates `isSandbox` onto `UserSubscription` during payment confirmation.
* **Analytics Filtering & Zero-Baseline Fix (`admin-analytics.service.ts`, `overview.service.ts`)**:
  * `getPlatformAnalyticsData({ locale, includeSandbox = false, includeSeeded = false })` excludes `isSandbox: true` (`FinancialInvoice`, `UserSubscription`, `DigitalOrder`, `AppointmentBooking`) and `isSeeded: true` (`User`, `DailyProfileStat`, `DailyLinkStat`, `Link`) by default.
  * When `prevMrr === 0`, return `mrrGrowthRate: null` so `AdminAnalyticsTab` renders `"—"` instead of a fake `+100%` spike.
  * Fix `sumByDay` and `overview.service.ts` fallback currency to use `reportingCurrency` (`catalog.baseCurrency`) so non-2-decimal currencies (`KWD` 3 decimals, `JPY` 0 decimals) round accurately.
  * Add an optional `"Show Test & Demo Data"` filter toggle pill in `AdminAnalyticsTab` calling `/api/admin/analytics?includeSandbox=1&includeDemo=1`.
* **Idempotent Backfill & Cleanup Utility (`prisma/cleanup-seed-sandbox.ts`)**:
  * Flags known showcase seed accounts (`client@anlinks.dev`, `fathi@anlinks.dev`, `FAMOUS_CREATORS` emails) and their `DailyProfileStat`/`DailyLinkStat` rows as `isSeeded: true`, backfills `FinancialInvoice.isSandbox = true` where the gateway was in test mode or matches sandbox transaction prefixes (`tx_sub_%`/`tx_test_%`), and provides `--purge-demo-stats` for operators wanting hard deletion of synthetic traffic rows. Also updates `seed.ts`, `seed-fathi.ts`, and `seed-creators.ts` to mark showcase inserts `isSeeded: true`.

## Alternatives Considered

### Alternative A: Leaving Country Auto-Detection Always Enabled with `"SA"` Default

* **Pros**: Requires zero changes to `src/app/api/subscriptions/plans/route.ts` or `currency-detector.service.ts`.
* **Cons**: Whenever CDN geo-headers are missing (local development, reverse proxies, automated integration requests), `country` falls back to `"SA"`, matching `SAR.autoDetectCountries` and silently overriding the admin's `isBaseCurrency = USD` setting. Even in production, visitors from Saudi Arabia would never see the platform's official `USD` default unless they manually switched away.
* **Reason for Rejection**: Rejected by author: official `baseCurrency` must be authoritative by default, controlled via an explicit opt-in `PlatformSetting.autoDetectVisitorCurrency` (`false` by default) and authentic CDN geo-headers only.

### Alternative B: Storing Global User Currency Only in Client `localStorage`

* **Pros**: Zero Prisma schema additions (`User.preferredCurrency`) and no `RootLayout` cookie reading.
* **Cons**: Server Components (`app/pricing/page.tsx`, `[username]` Bio Storefront SSR, server checkout loaders) cannot read `localStorage`, causing a visible `SAR/USD` price flash on every reload and failing to sync a logged-in creator's currency across devices or server payout balance computations.
* **Reason for Rejection**: Rejected by author: reading an HTTP cookie (`anlinks_currency`) synchronously in SSR alongside `User.preferredCurrency` eliminates hydration flicker and synchronizes server payouts/checkouts.

### Alternative C: Deleting Showcase Seed Scripts Instead of `isSeeded` & `isSandbox` Flags

* **Pros**: Avoids adding boolean columns to `User`, `DailyProfileStat`, `DailyLinkStat`, `FinancialInvoice`, and `UserSubscription`.
* **Cons**: Destroys local developer and QA showcase environments that depend on `prisma/seed.ts`, and leaves historical sandbox subscription invoices (`FinancialInvoice` lacking `isSandbox`) indistinguishable from real revenue.
* **Reason for Rejection**: Rejected by author: lightweight boolean flags (`isSeeded`, `isSandbox`) with default `false` filters in production analytics—paired with an idempotent cleanup/backfill script and optional admin inspection toggle—deliver clean real KPIs while preserving seed/test workflows.

### Alternative D: Re-labeling Numeric Base Prices (`99 SAR` -> `99 USD`) on Switch

* **Pros**: Avoids converting NFC/shipping/min-withdrawal constants through `convertWithCatalog`.
* **Cons**: Switching official currency from `SAR` to `USD` would inflate a 99 SAR (~$26.40) NFC card into $99 USD (3.75x price hike overnight) and misalign carrier shipping costs.
* **Reason for Rejection**: Rejected by author: explicit reference amounts (`{ amount: 99, currency: "SAR" }`, shipping `28/32/18 SAR`, floor `50 SAR`) converted via `convertWithCatalog` preserve economic value when `baseCurrency` changes.

## Risks & Mitigations

* **Prisma Test Delegate Mock Breakage**: Unit tests that mock `prisma.financialInvoice` or `prisma.user` with partial return mocks might reject strict new `where` shapes if an unexpected key throws. *Mitigation*: Keep `safeCall` guards on analytics queries and ensure `$queryRaw` clauses gracefully match `WHERE "status" = 'PAID' AND "isSandbox" = false` only when live Prisma is used, while adding explicit unit coverage for both mocked and PostgreSQL integration tests.
* **Gateway Currency Mismatch at Checkout**: A user viewing prices in `USD` might pick `mada` (`SAR`-only). *Mitigation*: Checkout UI auto-selects the first enabled gateway supporting `activeCurrency.code`; if the user switches manually to a single-currency gateway, server + UI settle cleanly in that gateway's supported currency with transparent conversion disclosure.
* **Historical `AudienceCustomer.totalSpent` Mixed Currencies**: Existing CRM rows summed before this change hold raw transaction currencies. *Mitigation*: All new CRM updates normalize via `baseAmount` (`catalog.baseCurrency`), and `CrmSummaryGrid` / `CrmCustomersTable` render live `baseCurrency` (or user-converted) formatting via shared money formatters.

--------------------------------------------------------------------------------

## Non-Functional Requirements

* **Security & Integrity**: Checkout APIs (`/api/subscriptions/checkout`, `/api/nfc-card/orders`, `/api/bio/[username]/products/checkout`, `/api/bio/[username]/appointments/book`) never accept client-supplied prices or FX rates; `POST /api/currencies/select` strictly validates `code` against active `CurrencyConfig` rows, enforces `sameSite=lax` on `anlinks_currency`, and applies rate limiting + `enforceSameOrigin`.
* **Performance & Zero Flicker**: `RootLayout` reads `anlinks_currency` and `getActiveCurrencyCatalog()` once per SSR render without blocking static public routes beyond existing dynamic headers; client FX calculations reuse `convertMoney` synchronously in memory.
* **Rollout & Rollback**: Schema migration `0006_currency_pref_and_analytics_hygiene` adds only nullable or boolean `@default(false)` columns (`preferredCurrency`, `isSeeded`, `isSandbox`, `autoDetectVisitorCurrency`), enabling zero-downtime deployment and trivial rollback.
* **Modularity & Localization**: Every modified or newly created module respects `<= 250` lines, zero `any`, logical RTL/LTR CSS utilities, and `ar`/`en`/`fr` dictionary parity.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

### Target Files to Create / Modify (Unified List)

1. **`prisma/schema.prisma` & `prisma/migrations/0006_currency_pref_and_analytics_hygiene/migration.sql` (Modify / Create)**
   * Add `preferredCurrency String?` and `isSeeded Boolean @default(false)` on `User`, `autoDetectVisitorCurrency Boolean @default(false)` on `PlatformSetting`, `isSandbox Boolean @default(false)` on `FinancialInvoice` and `UserSubscription` (with composite index on `FinancialInvoice(status, isSandbox, createdAt)`), and `isSeeded Boolean @default(false)` on `DailyProfileStat` and `DailyLinkStat`.
2. **`src/shared/server/currency-preference.server.ts` & `src/shared/server/currency-catalog.server.ts` (Create / Modify)**
   * Define `CURRENCY_COOKIE_NAME = "anlinks_currency"` and `resolveEffectiveRequestCurrency({ cookieCurrency, userPreferredCurrency, headers, catalog, autoDetectVisitorCurrency })`; enforce precedence (`User.preferredCurrency` -> cookie -> opt-in authentic CDN header -> `catalog.baseCurrency`), never fabricating `"SA"`.
3. **`src/app/api/currencies/route.ts`, `src/app/api/currencies/select/route.ts`, & `src/app/api/subscriptions/plans/route.ts` (Modify / Create)**
   * Add `POST /api/currencies/select` to persist `anlinks_currency` cookie and authenticated `User.preferredCurrency`. Update `GET /api/currencies` and `GET /api/subscriptions/plans` (`public-plans.service.ts` + `currency-detector.service.ts`) so `baseCurrency` leads by default, removing fallback `"SA"` country injection.
4. **`src/shared/currency/UserCurrencyProvider.tsx`, `src/shared/ui/CurrencySwitcher.tsx`, `src/shared/ui/index.ts`, & `src/app/layout.tsx` (Create / Modify)**
   * Mount `<UserCurrencyProvider>` inside `RootLayout` hydrated with initial active currency, `baseCurrency`, and `PublicCurrencyDTO[]`; build compact `<CurrencySwitcher />` with live conversion helpers and cross-tab `localStorage` sync.
5. **`src/features/landing/components/LandingHeader.tsx`, `LandingMobileDrawer.tsx`, `src/features/dashboard/components/DashboardSidebar.tsx`, & `DashboardShell.tsx` (Modify)**
   * Embed `<CurrencySwitcher />` cleanly alongside `<LanguageSwitcher />` on landing/public headers and inside the dashboard sidebar/shell.
6. **`src/app/pricing/page.tsx`, `src/features/landing/utils/pricing-card.utils.ts`, `usePricingBanner.ts`, `pricing-banner-helper.ts`, & `src/shared/lib/pricing-calculator.ts` (Modify)**
   * Remove `isAr ? "SAR" : "USD"` resets and static `DEFAULT_CHECKOUT_CURRENCIES` `"SAR"` base assumptions; consume `useUserCurrency()` and format using `resolveCurrencySymbol` / `formatMoney`.
7. **`src/features/landing/components/SubscriptionCheckoutModal.tsx`, `src/features/subscriptions/hooks/useSubscriptionCheckout.ts`, & `src/features/subscriptions/server/subscription-checkout-exec.helper.ts` (Modify)**
   * Default checkout currency to `activeCurrency.code` / `catalog.baseCurrency`, auto-select the first enabled gateway supporting the active currency instead of `"mada"`, persist `FinancialInvoice.isSandbox` + `UserSubscription.isSandbox` from `gateway.isTestMode`, and keep SAR conversion isolated strictly to `zatca-tlv.ts`.
8. **`src/features/bio/hooks/useBioDigitalStore.ts`, `src/features/bio/components/BioStoreCategoryTabs.tsx`, `src/features/scarcity/utils/geo-pricing.utils.ts`, `src/features/products/server/bio-checkout-exec.helper.ts`, & `bio-checkout.helper.ts` (Modify)**
   * Replace hardcoded `DISPLAY_CURRENCIES` (7 codes) and `"SAR"` / `"mada"` defaults with `useUserCurrency()`, switch geo-conversion math to live USD-pivot `CurrencySpec[]`, support gateway-aware currency routing, and default product creation currency to `catalog.baseCurrency`.
9. **`src/features/nfc-card/components/NfcCarrierAndSummaryBox.tsx`, `NfcOrderModal.tsx`, `src/features/nfc-card/server/nfc-checkout.service.ts`, `nfc-fulfillment.service.ts`, & `nfc-fulfillment.helper.ts` (Modify)**
   * Convert reference NFC pricing (`99 SAR`, shipping `28/32/18 SAR`) dynamically via `convertWithCatalog` into `baseCurrency` and `activeCurrency`, remove `supportedCurrencies: { has: "SAR" }` hardcoding, and format modal totals with live currency symbols.
10. **`src/features/dashboard/server/dashboard-summary.service.ts`, `src/shared/lib/revenue-aggregation.ts`, `src/features/crm/server/audience-crm.service.ts`, `src/features/crm/components/CrmSummaryGrid.tsx`, `CrmCustomersTable.tsx`, `src/features/settings/server/payout-balance.helper.ts`, & `payouts.service.ts` (Modify)**
    * Pass `catalog.baseCurrency` / `User.preferredCurrency` cleanly into dashboard summary, CRM LTV normalization (`baseAmount` aggregation + live `formatMoney`), and payout balance floors (`minWithdrawal` converted via FX rates while keeping `SARIE_INSTANT` `SAR` rule).
11. **`src/features/admin/components/AdminAnalyticsTab.tsx`, `src/features/admin/types/platform.types.ts`, `GatewayCard.tsx`, `PlanPricingCard.tsx`, `src/features/admin/server/admin-analytics.service.ts`, `admin-analytics-metrics.helper.ts`, `admin-analytics-builders.helper.ts`, `src/features/admin/server/financials/overview.service.ts`, & `src/app/api/admin/analytics/route.ts` (Modify)**
    * Filter `isSandbox: false` and `isSeeded: false` by default with optional `"Show Test & Demo Data"` toggle (`?includeSandbox=1&includeDemo=1`), replace `+100%` zero-baseline `mrrGrowthRate` with `null` (`"—"`), replace `currencySar` / `"SAR"` hardcoding across `AdminAnalyticsTab`, `GatewayCard` (`feeFixedCurrency`), `PlanPricingCard` (active `baseCurrency` first), and `overview.service.ts`, and round charts by `reportingCurrency`.
12. **`prisma/seed.ts`, `prisma/seed-fathi.ts`, `prisma/seed-creators.ts`, & `prisma/cleanup-seed-sandbox.ts` (Modify / Create)**
    * Tag seeded showcase accounts and synthetic `DailyProfileStat` / `DailyLinkStat` rows with `isSeeded: true`, and add idempotent cleanup/backfill script `prisma/cleanup-seed-sandbox.ts` (`--purge-demo-stats` option).
13. **`src/shared/i18n/dictionaries/{ar,en,fr}.*.ts` & Tests (`tests/unit/global-currency-propagation.test.tsx`, `tests/unit/admin-analytics-hygiene.test.ts`, `tests/integration/admin-currency-system.test.ts`) (Modify / Create)**
    * Add localized labels for currency switcher, gateway conversion notices, analytics demo-data toggle, and `"—"` empty baseline; cover currency precedence, conversion math, `isSandbox`/`isSeeded` analytics filtering, and backward-compatible mocked Prisma delegates.

### Verification Plan

* **Schema & Migration Parity**: `npx prisma validate` and `bash scripts/check-migration-parity.sh`.
* **Type Checking & Static Analysis**: `npx tsc --noEmit` and `npm run lint -- --max-warnings 0`.
* **Unit & Integration Tests**: `npx vitest run tests/unit/global-currency-propagation.test.tsx tests/unit/admin-analytics-hygiene.test.ts tests/unit/currency-system-hardening.test.ts tests/unit/money-currency-engine.test.ts tests/integration/admin-currency-system.test.ts`, full `npm run test:unit`, and `npm run test:integration`.
* **Production Build**: `npm run build` (`0` errors).

--------------------------------------------------------------------------------

*Drafted with EGM*
