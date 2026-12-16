# Unified Multi-Currency System, Official Base Currency & Conversion Engine

*   **Author:** Ammar
*   **Status:** Approved
*   **Date:** 2026-12-15

--------------------------------------------------------------------------------

## Overview

This design establishes a single, ISO-4217-compliant multi-currency foundation for AN LINKS by separating three distinct currency roles that are currently tangled across the codebase:

1. **FX Storage Pivot (`USD`)**: The stable mathematical anchor (`exchangeRateToUSD`) used inside `CurrencyConfig` and external `open.er-api.com` synchronization.
2. **Official Platform Currency (`CurrencyConfig.isBaseCurrency`)**: The admin-selected platform currency exposed dynamically by `GET /api/currencies`, used as the fallback visitor currency, and used to render Admin analytics, MRR, bookings, and creator summary conversions.
3. **Settlement & Payout Rail Currency**: The immutable currency required by a selected payment gateway (`PaymentGateway.supportedCurrencies`) or banking payout rail (`SAR` for Saudi IBAN / `SARIE_INSTANT`, alongside explicit currencies for admin-approved manual bank payouts).

On top of this separation, the feature replaces seven duplicated, 2-decimal-hardcoded FX helpers with one pure shared conversion engine (`src/shared/lib/money/`) powering visitor storefront/subscription conversion, creator dashboard earnings/payouts, and an interactive Admin/Dashboard currency converter while preserving immutable transaction FX snapshots on orders, invoices, bookings, and ledger entries.

## The Problem

Inspection of the current AN LINKS codebase shows that multi-currency pricing, official currency configuration, and settlement accounting contradict one another in five critical ways:

1. **Split-Brain Official Currency**: `currencies.service.ts` lets admins toggle `CurrencyConfig.isBaseCurrency`, yet `src/app/api/currencies/route.ts` hardcodes `baseCurrency: "USD"`, while `admin-analytics-metrics.helper.ts`, `overview.service.ts`, `admin-bookings.service.ts`, `payout-balance-math.helper.ts`, and `payouts.service.ts` hardcode `"SAR"` (`toSar`, `createBalanceSarConverter`, `minWithdrawal: 50`).
2. **ISO-4217 Precision & Webhook Failure**: `CurrencyConfig.decimals` exists in Prisma (`0 | 2 | 3`) and `currency-units.ts` converts outbound gateway payloads with it, yet `psp-webhook-parsers.service.ts` hardcodes `rawMinor / 100` for Stripe and Moyasar/Mada/Apple Pay/STC Pay webhooks—triggering 100x underpay false rejections on `JPY` and 10x over-crediting on `KWD`/`BHD`/`OMR`. Admin CRUD, DTOs, ZATCA TLV helpers, and all 7 rounding functions also ignore `decimals` and hardcode `* 100 / 100`.
3. **Duplicated & Divergent FX Math**: Seven different conversion utilities exist across `shared/lib/` and feature folders—including `geo-pricing.utils.ts` (`GCC_EXCHANGE_RATES`), which uses `SAR` as a pivot with stale values (`EGP: 13.1` vs `50.25` in `BASELINE_RATES_TO_USD`).
4. **Mutable Historical Ledgers & Missing Currency Fields**: `AppointmentBooking` has no `currency` column (reading mutable `ConsultationService.currency`), `PromotionCoupon` (`FIXED_AMOUNT`), `CreatorCoupon` (`FIXED`), and `PaymentGateway.feeFixed` lack currency denominations, and `computeBalanceWithDb` re-values past multi-currency earnings at spot rates while subtracting `PayoutRequest.amount` without currency checks.
5. **Unsafe External FX Sync & Checkout Surprises**: `syncAllCurrencyRates` silently persists hardcoded `FALLBACK_RATES_TO_USD` into PostgreSQL if `open.er-api.com` fails, reads 1-hour cached fetches (`revalidate: 3600`), and has no lock flag (`isRateLocked`) to protect manual admin rates. Meanwhile, buyers lack clear pre-checkout disclosure when a gateway settles in a currency different from their browsing currency.

## Goals

*   **Single Atomic Official Currency**: Guarantee via database constraint (`WHERE "isBaseCurrency" = true`) and `$transaction` that exactly one active `CurrencyConfig` row is `isBaseCurrency`, and propagate it across `/api/currencies`, default display pricing, and Admin analytics/reporting.
*   **Full ISO-4217 Precision**: Propagate `CurrencyConfig.decimals` (`0 | 2 | 3`) across Admin CRUD, public/internal DTOs, inbound PSP webhook parsing (`fromMinorUnits`), ZATCA receipt math, and `Intl.NumberFormat` rendering with zero hardcoded `/ 100` or `.toFixed(2)` arithmetic.
*   **One Unified `(A -> B)` Conversion Engine**: Consolidate all currency conversion and plan/store price helpers into a single zero-DB domain module parameterized by `RateMap` and `decimals`, removing divergent `GCC_EXCHANGE_RATES` and redundant `toSar` wrappers.
*   **Three Coherent Conversion Surfaces**:
    1. *Visitor Storefront & Subscriptions*: Pre-checkout `≈` converted display prices, gateway-filtered checkout with upfront disclosure whenever settlement currency differs from display currency, and locked server-verified settlement amounts.
    2. *Creator Dashboard & Payouts*: Indicative total balance in preferred/official currency alongside exact per-currency breakdown, strict `SAR` lock for `SARIE_INSTANT` payouts, currency-normalized `PayoutRequest` deduction, and explicit currency support for admin-approved manual payouts.
    3. *Interactive Currency Converter*: Shared widget in Admin Financials and Creator Dashboard backed live by active `CurrencySpec[]` (`1 USD = X` clarity plus arbitrary `A <-> B` calculation).
*   **Historical Immutability & Sync Safety**: Persist `AppointmentBooking.currency`, denominate fixed coupons and gateway fixed fees explicitly, store immutable FX snapshots (`presentment*`, `settlement*`, `base*`, `fxRateApplied`, `fxSnapshotAt`) on commerce/ledger records, and prevent `syncAllCurrencyRates` from writing fallback constants or overwriting `isRateLocked` currencies.

## Non-Goals

*   Rewriting `CurrencyConfig.exchangeRateToUSD` rows relative to a changing base currency (internal storage pivot remains fixed to `USD`).
*   Building multi-currency creator sub-wallets with intra-ledger FX trading or currency conversion journal transfers.
*   Silently switching buyer charge currency between clicking "Pay" and PSP redirect without explicit pre-checkout UI disclosure.
*   Supporting non-SAR automated instant wire rails (`SARIE_INSTANT` remains strictly `SAR` + Saudi IBAN).
*   Adding automated recurring background FX sync cron jobs or real-time market streaming beyond explicit Admin sync (`no-store`) and manual overrides.

## Resolved Design Decisions (Post-Review)

*   **Creator Minimum Withdrawal Scaling (Resolved)**: `SARIE_INSTANT` remains strictly anchored at `50 SAR` + verified Saudi IBAN. Manual payout requests compute the minimum floor dynamically from a `50 SAR` baseline via `convertMoney(50, "SAR", targetCurrency, specs)` (no speculative `PlatformSetting` schema churn).
*   **ZATCA VAT Currency Rule Reconciliation (Resolved)**: Platform subscription/NFC invoices (`zatca-tlv.ts`) compute VAT whenever `vatNumber` is configured (`vatRate > 0`), accepting an optional `fxRateToSar` to encode ZATCA Phase 1 TLV Tags 4–5 in `SAR` (`2` decimals via `toMajorUnits`). Storefront order receipts (`order-receipt.service.ts`) keep VAT gated on `vatNumber && order.currency === "SAR"` rounded cleanly via `roundMoney`.

## Critical User Journeys (CUJs)

### CUJ 1: Admin Designates Official Platform Currency & Manages Locked/Synced Rates

*   **Given**: `SAR` is currently active with `isBaseCurrency: true`, `USD` is active (`1.0`), `KWD` is active (`decimals: 3`, `0.3075`), and Admin has locked a custom `EGP` rate (`isRateLocked: true`).
*   **When**: Admin triggers "Sync Live Rates" while `open.er-api.com` is reachable (or unavailable), edits `KWD` decimals/rate in `CurrencyRateModal`, and promotes `AED` (active) as the new `isBaseCurrency` (explicitly previewing `1 USD = X` alongside live cross-rates `1 AED = Y`).
*   **Then**: Live sync updates unlocked rates via `cache: "no-store"`, skips `EGP` (`isRateLocked: true`), and aborts with a clear warning if the upstream provider fails without saving static fallbacks. Promoting `AED` runs atomically inside `$transaction`, updates `GET /api/currencies` (`baseCurrency: "AED"`) and Admin analytics projection currency, logs the transition in `FinancialAuditLog`, and leaves all existing invoices and closed ledger snapshots unaltered.

### CUJ 2: Visitor Converts Store/Plan Price & Completes Gateway-Aware Checkout

*   **Given**: A creator product is priced at `100 SAR`, visitor visits from `KW` (auto-detected `KWD` with `3` decimals) or picks `USD` in the storefront/pricing switcher, and `mada` only supports `["SAR"]` while `stripe` supports `["SAR", "USD", "AED", "KWD"]`.
*   **When**: Visitor views the storefront card (`≈ KWD` indicative estimate), enters checkout, selects either `stripe` (`KWD`) or `mada` (which settles in `SAR`), and authorizes payment.
*   **Then**: Selecting `stripe` locks and charges exact `KWD` minor units (`toMinorUnits` at `decimals: 3`), and the incoming Stripe webhook parses `fromMinorUnits(rawMinor, "KWD", 3)` cleanly without false underpay errors. Selecting `mada` discloses upfront before payment authorization that settlement runs in `100.00 SAR`, creates a server-verified quote snapshot (`presentment*`, `settlement*`, `base*`, `fxRateApplied`), and records the completed order immutably.

### CUJ 3: Creator Inspects Multi-Currency Earnings, Uses Converter & Requests Payout

*   **Given**: Creator has earned settled orders in `SAR` and `USD` plus consultation bookings with snapshotted `AppointmentBooking.currency`, and sees converted portfolio totals in Dashboard Analytics and Payouts alongside the interactive Currency Converter widget.
*   **When**: Creator opens the Payouts panel, tests amounts in the interactive converter (`USD <-> SAR/AED/KWD`), and submits a bank withdrawal request via either `SARIE_INSTANT` (`SAR` + verified Saudi IBAN) or a manual bank payout request (`currency` matching configured rail).
*   **Then**: Dashboard displays native per-currency totals cleanly alongside `≈` indicative base-currency equivalents (`decimals`-accurate), `SARIE_INSTANT` rejects non-SAR or non-Saudi-IBAN requests cleanly while normalizing `PayoutRequest` deductions by currency (`computeBalanceWithDb`), and approved payouts lock the settled payout currency and rate without retroactive drift.

## Technical Plan (Architecture)

### 1. Three-Role Monetary Architecture & Flow

```text
+-----------------------------------------------------------------------------------+
| 1. CurrencyConfig (DB Single Source of Truth)                                     |
|    - Storage Pivot: USD (exchangeRateToUSD = units per 1 USD)                     |
|    - Official Currency: isBaseCurrency = true (Partial Unique Index: max 1 active)|
|    - ISO-4217 Precision: decimals (0 | 2 | 3), symbol, symbolEn, nameEn           |
|    - Rate Lock & Provenance: isRateLocked, fxRateSource (AUTO|MANUAL),            |
|      fxRateUpdatedAt                                                              |
+-----------------------------------------+-----------------------------------------+
                                          |
                                          v
+-----------------------------------------------------------------------------------+
| 2. Shared Server Catalog (src/shared/server/currency-catalog.server.ts)           |
|    - Loads active CurrencySpec[], officialBaseCurrency, and rateMap               |
|    - Atomic Base Switch: prisma.$transaction (require isActive && rate > 0)       |
|    - Safe Sync: open.er-api.com (cache: "no-store"), aborts on outage, skips      |
|      isRateLocked rows, never writes static FALLBACK_RATES_TO_USD to PostgreSQL   |
+-----------------------------------------+-----------------------------------------+
                                          |
                                          v
+-----------------------------------------------------------------------------------+
| 3. Pure ISO-4217 Math Core (src/shared/lib/money/ — Zero DB / Zero React)         |
|    - convertMoney(amount, from, to, specs): full-precision (amount/rFrom)*rTo,    |
|      single HALF_UP rounding to target decimals (0|2|3); identity A->A returns    |
|      quantized amount unchanged                                                   |
|    - formatMoney(amount, spec, locale): Intl.NumberFormat + LTR <bdi> safety      |
|    - minor units: currency-units.ts (toMinorUnits / fromMinorUnits)               |
+------------+----------------------------+-----------------------------+-----------+
             |                            |                             |
             v                            v                             v
+-------------------------+  +-------------------------+   +------------------------+
| Visitor & Checkout      |  | Creator Dashboard       |   | Admin Analytics &      |
| - Pre-checkout: approx  |  | - Indicative totals (~) |   |   Financials           |
|   in displayCurrency    |  |   in official/pref cur  |   | - Re-projects metrics  |
| - Gateway capability:   |  | - SARIE_INSTANT locked  |   |   into isBaseCurrency  |
|   charge displayCur if  |  |   to SAR + Saudi IBAN   |   | - Uses tx snapshots    |
|   supported, else show  |  | - Manual payout allows  |   |   when present, else   |
|   settlementCur upfront |  |   configured currency   |   |   current specs        |
| - Snapshot locked tx    |  | - Interactive Converter |   | - Interactive Converter|
+-------------------------+  +-------------------------+   +------------------------+
```

### 2. Schema Changes (`prisma/schema.prisma` + SQL Migration)

1. **`CurrencyConfig` Hardening & Metadata**:
   * Add `nameEn String?`, `symbolEn String?`, `isRateLocked Boolean @default(false)`, `fxRateSource String @default("AUTO")` (`AUTO | MANUAL | SEED`), `fxRateUpdatedAt DateTime?`.
   * Keep `exchangeRateToUSD Float` strictly anchored to `1 USD` (`USD` itself strictly locked at `1.0`) regardless of which currency holds `isBaseCurrency: true`.
   * Clean up any duplicate `isBaseCurrency = true` rows in SQL migration (preserving `'SAR'`), then add PostgreSQL partial unique index:
     `CREATE UNIQUE INDEX "CurrencyConfig_single_base_currency_idx" ON "CurrencyConfig" ("isBaseCurrency") WHERE "isBaseCurrency" = true;`
   * Allowlist `CurrencyConfig_single_base_currency_idx` in `scripts/check-migration-parity.sh` because Prisma `migrate diff --to-schema-datamodel` omits `WHERE` partial index predicates.
2. **Denominating Missing Currency Fields**:
   * Add `currency String @default("SAR")` to `AppointmentBooking` and backfill existing rows from `ConsultationService.currency`.
   * Add `currency String?` to `PromotionCoupon` and `CreatorCoupon` (backfill `CreatorCoupon` from linked `DigitalProduct.currency` else `'SAR'`; active fixed `PromotionCoupon` rows default to `'SAR'`).
   * Add `feeFixedCurrency String @default("SAR")` to `PaymentGateway` (backfill `'fawry' -> 'EGP'`, `'paypal'/'stripe' -> 'USD'`, others `'SAR'`) so fixed gateway fees are converted cleanly into the order settlement currency before deduction in `settlement.service.ts`.
3. **Immutable Transaction & Ledger FX Snapshots (Nullable & Additive)**:
   * Add nullable snapshot fields to `DigitalOrder`, `FinancialInvoice`, `AppointmentBooking`, `NfcCardOrder`, `PayoutRequest`, `CreatorLedgerEntry`, and `AffiliateConversion`:
     * `presentmentCurrency String?` / `presentmentAmount Float?` (what buyer saw)
     * `settlementCurrency String?` / `settlementAmount Float?` (what PSP/rail settled)
     * `baseCurrency String?` / `baseAmount Float?` (official currency snapshot at tx time)
     * *(Preserve `fxRateApplied Float?` and defensive `isActive ?? true` / `decimals` defaults so existing unit & integration mocks remain compatible.)*
     * `fxRateApplied Float?` / `fxSnapshotAt DateTime?`
   * Legacy rows without snapshots keep `null` values and fall back safely to native `currency` + active `CurrencyConfig` during analytics projection without mutating stored columns.

### 3. Shared Pure Math (`src/shared/lib/money/`) & Server Catalog (`src/shared/server/`)

* **`src/shared/lib/money/` (Zero DB, Zero React)**:
  * Re-export and extend `currency-units.ts` (`normalizeCurrencyCode`, `currencyDecimals`, `toMinorUnits`, `fromMinorUnits`, `toMajorUnits`).
  * Implement `roundMoney(amount, currencyCode, decimalsOverride?)` and `convertMoney({ amount, fromCurrency, toCurrency, specs, fallbackRates? })` using high-precision intermediate division/multiplication and single-step `HALF_UP` rounding to `target.decimals` (`0 | 2 | 3`). Return unscaled quantized value directly when `from === to`.
  * Implement `formatMoney(amount, spec, locale)` and `formatRatePreview(fromCode, toCode, specs)` using `Intl.NumberFormat` respecting `spec.decimals` and `symbolEn` vs `symbol`.
  * Replace redundant converters in `revenue-aggregation.ts`, `admin-analytics-metrics.helper.ts` (`round2`, `toSar`), `payout-balance-math.helper.ts` (`createBalanceSarConverter`), `creator-affiliate-currency.helper.ts` (`normalizeCommissionToSar`), `live-exchange-rates.service.ts` (`convertUSDAmount`), `pricing-calculator.ts` (`roundCurrency`), and `geo-pricing.utils.ts` (`GCC_EXCHANGE_RATES`).
* **`src/shared/server/currency-catalog.server.ts`**:
  * Single request-scoped DB loader accepting optional `db = prisma` (no cross-request static module TTL cache so transactional isolation & Vitest mocks work deterministically) providing `getActiveCurrencyCatalog(db?)` (`currencies: CurrencySpec[]`, `baseCurrency: string`, `rateMap: Record<string, CurrencySpec>`), replacing `currency-rates.server.ts`, `currency-detector.service.ts`, and `public-plans.service.ts` currency queries. Safely defaults `isActive ?? true`, `baseCurrency ?? "SAR"`, and `currencyDecimals(c.code, c.decimals)`.
  * Move `syncLiveExchangeRates(adminId, options?)` here from `features/subscriptions/server`: fetches `open.er-api.com/v6/latest/USD` with `cache: "no-store"`, rejects fallback responses (`provider !== "open-er-api"`) with explicit `502` error without writing `FALLBACK_RATES_TO_USD` to DB, skips `isRateLocked === true` and `USD` (`1.0` immutable), skips abnormal `>25%` swings unless explicit `force: true`, and updates `exchangeRateToUSD`, `fxRateSource: "AUTO"`, `fxRateUpdatedAt` inside a transaction + audit log.
  * Webhook settlement & parser parity: `psp-webhook-parsers.service.ts` uses `fromMinorUnits(rawMinor, curr, decimals)` instead of `/ 100`, and payment capture tolerances in `subscription-webhook-exec.helper.ts`, `nfc-capture.helper.ts`, and `recurring-webhook.service.ts` use `0.5 * 10 ** -decimals` (safe for `0`-decimal currencies like `JPY`).

### 4. Admin Controls & Official Base Currency Switching

* **Atomic Base Switch (`currencies.service.ts`)**:
  * Wrap `isBaseCurrency: true` promotion inside `prisma.$transaction`: require target row `isActive === true` and `exchangeRateToUSD > 0`; refuse deactivating or zero-rating the active base currency; unset previous base row, set new base row, and record `UPDATE_BASE_CURRENCY` (`prev -> next`) in `FinancialAuditLog`.
* **ISO-4217 `decimals` & Rate Lock Management**:
  * Expose `decimals` (`0 | 2 | 3`), `nameEn`, `symbolEn`, and `isRateLocked` in `AdminCurrencyItem`, `CreateCurrencyInput`, `UpdateCurrencyInput`, `CurrenciesTable.tsx`, `CurrencyRateModal.tsx`, and `NewCurrencyModal.tsx`.
  * Make Admin UI clarify rate orientation per row (`1 USD = [input] CODE`) alongside a live cross-rate indicator (`1 [OfficialBase] ≈ X [CODE]`), warn on rate staleness (`> 24h`) or >10% manual delta, and show an impact confirmation dialog before switching `isBaseCurrency` or deactivating an active currency.
* **Dynamic Plan Matrix & Analytics**:
  * `PlanPricingMatrix.tsx` renders tabs from live active `currencies` instead of hardcoded `["SAR", "USD", "AED", "EGP"]`.
  * `admin-analytics*.ts`, `overview.service.ts`, and `admin-bookings.service.ts` replace `toSar` and `totalGmvSar` calculations with `convertMoney(..., toCurrency: catalog.baseCurrency)` via SQL `GROUP BY` aggregations returning `reportingCurrency: catalog.baseCurrency`.

### 5. Gateway-Aware Checkout, Webhook Precision & Tax Alignment

* **Inbound Webhook ISO-4217 Fix (`psp-webhook-parsers.service.ts`)**:
  * Replace all `rawMinor / 100` with `Number(fromMinorUnits(rawMinor, currency, decimalsOverride))`, and scale webhook underpay tolerance dynamically by `10 ** -decimals` (e.g., `1` for `JPY`, `0.01` for `SAR`/`USD`, `0.005` for `KWD`/`BHD`).
* **Transparent Presentment vs. Settlement Flow (`bio-checkout`, `subscription-checkout`, `appointments`, `nfc`)**:
  * Visitor selects `displayCurrency` (initialized from `detectVisitorCurrency`, persisted cleanly). Storefront cards show approximate `≈` formatted prices when `product.currency !== displayCurrency`.
  * At checkout payment selection, eligible gateways advertise native `displayCurrency` support when `gateway.supportedCurrencies.includes(displayCurrency)`. When a buyer chooses a restricted rail (e.g., `mada` only supporting `SAR` while viewing `USD`), checkout locks the target `settlementCurrency` (`gateway.supportedCurrencies` matching `baseCurrency -> product.currency -> supportedCurrencies[0]`) and renders an explicit pre-authorization disclosure banner showing both `presentmentAmount` and exact `settlementAmount` before redirecting to the PSP.
  * Server recomputes conversion from authoritative `CurrencyConfig`, enforces quote matching if client submits `expectedSettlementAmount` / `expectedSettlementCurrency` (`409 QUOTE_CHANGED` on drift), converts fixed coupons and `PaymentGateway.feeFixed` via `(couponCurrency -> settlementCurrency)`, and writes immutable snapshot columns onto `DigitalOrder`, `FinancialInvoice`, `AppointmentBooking`, and `CreatorLedgerEntry`.
* **ZATCA VAT Rule**:
  * Apply 15% KSA VAT only when tax rules apply (`settlementCurrency === "SAR"` or KSA customer/taxable configuration), compute ZATCA Phase 1 TLV amounts in `SAR` converted via the invoice's locked FX snapshot if settled outside `SAR`, and format TLV amounts using `toMajorUnits` (`2` decimals for `SAR`).

### 6. Creator Dashboard, Payout Balance Integrity & Interactive Converter

* **Balance Normalization & Concurrency (`payout-balance.helper.ts`, `payouts.service.ts` & `instant-payout.service.ts`)**:
  * Acquire `pg_advisory_xact_lock` inside `instant-payout.service.ts` (matching `payouts.service.ts`) to prevent concurrent instant and manual payout requests from double-spending balance.
  * Normalize `DigitalOrder`, `AppointmentBooking`, `AffiliateCommissionLog`, and `CreatorLedgerEntry` into the requested payout/reporting currency using snapshotted amounts when available (else live `convertMoney`), and **explicitly convert `PayoutRequest.amount` by `PayoutRequest.currency`** instead of summing raw numbers (removing dead `REJECTED` filter and currency-blind `aggregate()` fallback while staying compatible when inline test mocks omit `currency`).
  * Enforce `SARIE_INSTANT` strictly for `currency === "SAR"` with verified Saudi IBAN (`^SA`), while allowing admin-approved `MANUAL` bank `PayoutRequest` entries in active configured payout currencies (validating against normalized available balance and `convertMoney(50, "SAR", targetCurrency, specs)` dynamic rail floor).
  * Preserve `admin-analytics.service.ts` `$queryRaw` query count compatibility while guarding `appointmentBooking` calls safely (`safeCall`).
* **Interactive Currency Converter Component (`src/shared/ui/CurrencyConverterWidget.tsx`)**:
  * Pure client calculator receiving `currencies: PublicCurrencyDTO[]` and `officialCurrency: string`: allows selecting source currency, target currency, swapping pairs, respecting `decimals` (`0|2|3`), and displaying applied rate provenance (`1 USD = X`, `source`, `fxRateUpdatedAt`) with an explicit non-binding estimate notice alongside Creator Payouts and Admin Currencies tabs.

--------------------------------------------------------------------------------

## Alternatives Considered

### Alternative A: Dynamically Rewrite All `CurrencyConfig` Exchange Rates When `isBaseCurrency` Changes

*   **Pros**: Admin edits rates directly relative to whichever currency is currently marked `isBaseCurrency` without mentally mapping through USD.
*   **Cons**: Switching `SAR -> EUR -> AED -> SAR` mutates every stored `Float` exchange rate repeatedly, accumulating compounding precision drift. It also breaks 1:1 ingestion from `open.er-api.com/v6/latest/USD` unless external sync inverts and rescales every rate on every fetch, creating a race condition if `isBaseCurrency` toggles mid-sync.
*   **Reason for Rejection**: Rejected by author: keeping `USD` (`exchangeRateToUSD`) as the immutable storage pivot while rendering an Admin UI cross-rate helper (`1 [OfficialBase] ≈ X [CODE]`) eliminates cumulative database rate drift with zero schema rewrites on base switches.

### Alternative B: Multi-Currency Creator Sub-Wallets with Ledger-Level FX Swaps

*   **Pros**: Creators hold separate per-currency ledger buckets (`SAR` wallet, `USD` wallet, `EUR` wallet) and execute explicit wallet-to-wallet conversion journal entries prior to withdrawal.
*   **Cons**: Requires multi-account double-entry FX journal tables, realized vs. unrealized FX gain/loss accounting, and swap-spread governance—even though AN LINKS creators do not maintain multi-currency bank accounts or trade currencies inside the platform.
*   **Reason for Rejection**: Rejected by author: disproportionately heavy ledger complexity for link-in-bio payouts. Keeping native transaction records with immutable checkout FX snapshots and normalizing payouts at request/settlement time provides complete auditability without wallet swap tables.

### Alternative C: Silent Server-Side Gateway Currency Fallback (`B -> C` After Clicking Pay)

*   **Pros**: Buyers never see a disabled gateway option and minimal UI changes are needed on payment buttons.
*   **Cons**: A buyer seeing `100 USD` at checkout gets silently billed `375.08 SAR` (plus issuer cross-border FX spread) on their card statement, triggering support disputes, chargebacks, and webhook mismatch debugging confusion.
*   **Reason for Rejection**: Rejected by author: settlement currency switches must filter capabilities or present an explicit upfront dual-currency disclosure banner before payment authorization, backed by server quote verification (`409 QUOTE_CHANGED`).

--------------------------------------------------------------------------------

## Non-Functional Requirements

*   **Security & Price-Integrity**: Client requests may declare preferred `displayCurrency` and optional `expectedSettlementCurrency` / `expectedSettlementAmount`, but server routes MUST recompute every monetary price, coupon conversion, fee, VAT amount, and `toMinorUnits` payload from PostgreSQL records (`CurrencyConfig`, `DigitalProduct`, `PlanPrice`, `PaymentGateway`) and reject stale/tampered quotes with `409`.
*   **Performance & Latency**: Replace unbounded `findMany` scans over platform-wide `AppointmentBooking` rows in `admin-analytics.service.ts` and `admin-bookings.service.ts` with currency-grouped aggregates or indexed queries; cache active `CurrencyConfig` lookups per request / short TTL (60s) invalidated atomically upon admin updates or rate sync.
*   **Rollout & Rollback Safety (4 Phases)**:
    1. *Phase 1 (Additive Schema)*: Deploy nullable snapshot columns (`presentment*`, `settlement*`, `base*`, `fxRateApplied`, `fxSnapshotAt`), `AppointmentBooking.currency` (backfilled from `ConsultationService.currency`), coupon/fee currency columns, `isRateLocked`/`fxRateSource`/`fxRateUpdatedAt`, and partial unique index on `CurrencyConfig.isBaseCurrency`. Older app instances ignore nullable columns safely.
    2. *Phase 2 (Precision & Guard Fixes)*: Deploy `fromMinorUnits` webhook parsing, safe `syncAllCurrencyRates`, atomic `isBaseCurrency` switch, and unified `src/shared/lib/money/`.
    3. *Phase 3 (Dual-Write Snapshots & Base Propagation)*: Write immutable snapshots on new orders/invoices/bookings/payouts and route `GET /api/currencies`, analytics, and payout balances through `catalog.baseCurrency`. If code rollback is ever required, existing `amount` and `currency` columns remain intact and unambiguous.
    4. *Phase 4 (UX Surfaces & Interactive Converter)*: Enable storefront `≈` conversion indicators, pre-checkout gateway settlement disclosure, Admin cross-rate UI, and `CurrencyConverterWidget`.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

### Target Files to Create/Modify

#### 1. `prisma/schema.prisma` & New Additive SQL Migration (`prisma/migrations/<ts>_currency_base_snapshots/`) (Modify / Create)
*   **Type / Scope**: Database Schema & PostgreSQL Migration
*   **Proposed Changes**:
    *   Extend `CurrencyConfig` with `nameEn String?`, `symbolEn String?`, `isRateLocked Boolean @default(false)`, `fxRateSource String @default("AUTO")`, and `fxRateUpdatedAt DateTime?`.
    *   Add SQL partial unique index guaranteeing at most one active official currency: `CREATE UNIQUE INDEX "CurrencyConfig_single_base_currency_idx" ON "CurrencyConfig" ("isBaseCurrency") WHERE "isBaseCurrency" = true;`.
    *   Add `currency String @default("SAR")` to `AppointmentBooking` and backfill existing rows from `"ConsultationService"."currency"` in migration SQL.
    *   Add `currency String?` to `PromotionCoupon` and `CreatorCoupon` (backfilling active fixed-amount coupons to `"SAR"`).
    *   Add `feeFixedCurrency String @default("SAR")` to `PaymentGateway` (backfilling from gateway default currency in `prisma/data/financials-gateways-currencies.ts`).
    *   Add nullable immutable FX snapshot columns (`presentmentCurrency String?`, `presentmentAmount Float?`, `settlementCurrency String?`, `settlementAmount Float?`, `baseCurrency String?`, `baseAmount Float?`, `fxRateApplied Float?`, `fxSnapshotAt DateTime?`) to `DigitalOrder`, `FinancialInvoice`, `AppointmentBooking`, `NfcCardOrder`, `PayoutRequest`, `CreatorLedgerEntry`, and `AffiliateConversion`.
*   **Rationale**: Eliminates retroactive currency mutation on historical bookings, denominates fixed discounts/fees cleanly, and enforces single base-currency atomicity in PostgreSQL.

#### 2. `src/shared/lib/money/currency-spec.ts`, `src/shared/lib/money/currency-math.ts`, `src/shared/lib/money/index.ts` (Create)
*   **Type / Scope**: Pure Shared Domain Math (`Zero DB`, `Zero React`)
*   **Proposed Changes**:
    *   Define canonical `CurrencySpec` (`code`, `symbol`, `symbolEn?`, `decimals: 0 | 2 | 3`, `exchangeRateToUSD`, `isBaseCurrency?`, `isRateLocked?`, `fxRateSource?`, `fxRateUpdatedAt?`).
    *   Implement `roundMoney(amount, code, decimalsOverride?)` using `HALF_UP` quantization backed by `src/shared/lib/currency-units.ts` (`toMinorUnits` / `fromMinorUnits` / `currencyDecimals`).
    *   Implement `convertMoney({ amount, fromCurrency, toCurrency, specs, fallbackRates? })` executing `amount * (rateTo / rateFrom)` in full precision before single-step `roundMoney`, returning quantized `amount` directly when `from === to`, and throwing typed errors on invalid/non-positive rates or negative/non-finite amounts.
    *   Implement `formatMoney(amount, spec, locale)` (`Intl.NumberFormat` respecting `spec.decimals`) and `resolveRatePreview(fromCode, toCode, specs)`.
*   **Rationale**: Replaces 7 duplicated, 2-decimal-hardcoded FX utilities with one deterministic source of math truth across client and server.

#### 3. `src/shared/lib/currency-units.ts`, `src/shared/lib/revenue-aggregation.ts`, `src/shared/lib/pricing-calculator.ts`, `src/shared/lib/zatca-tlv.ts`, `src/features/scarcity/utils/geo-pricing.utils.ts` (Modify)
*   **Type / Scope**: Shared Domain & Utility Consolidation
*   **Proposed Changes**:
    *   Rewire `convertCurrencyAmount` (`revenue-aggregation.ts`) and `roundCurrency` / `resolvePlanPriceAmount` (`pricing-calculator.ts`) to delegate to `src/shared/lib/money/` honoring target `decimals` and dynamic `officialBaseCurrency` (removing hardcoded `SAR` / `3.7508` assumptions).
    *   Deprecate divergent `GCC_EXCHANGE_RATES` and `sarRate` pivot in `geo-pricing.utils.ts` so `convertAndFormatPrice` wraps `convertMoney` + `formatMoney`.
    *   Update `zatca-tlv.ts` (`computeVatBreakdown`, `generateZatcaQrPayload`) to accept locked SAR FX conversion for non-SAR taxable invoices and format TLV amounts with exact 2-decimal `SAR` precision rather than generic `.toFixed(2)`.
*   **Rationale**: Eliminates `EGP: 13.1` vs `50.25` divergence and 0/3-decimal truncation across pricing, reporting, and ZATCA tax receipts.

#### 4. `src/shared/server/currency-catalog.server.ts` & `src/shared/lib/currency-rates.server.ts` (Create / Modify)
*   **Type / Scope**: Shared Server Catalog & Live FX Sync
*   **Proposed Changes**:
    *   Create `currency-catalog.server.ts` to load active `CurrencySpec[]`, resolve `officialBaseCurrency` (reading DB `isBaseCurrency: true`, falling back cleanly only if unseeded), cache with short-TTL tag invalidation, and detect visitor currency via `autoDetectCountries` -> `officialBaseCurrency`.
    *   Implement `syncLiveExchangeRates(adminId)` using `fetch("https://open.er-api.com/v6/latest/USD", { cache: "no-store" })`: reject fallback error payloads without writing static constants to PostgreSQL, skip `USD` and rows where `isRateLocked === true`, enforce sanity delta guards (`> 25%` unless `force: true`), update `exchangeRateToUSD` + `fxRateSource: "AUTO"` + `fxRateUpdatedAt`, and emit structured audit/warning telemetry.
    *   Extend `currency-rates.server.ts` (`CurrencyRateRow`) with optional `decimals` and `isBaseCurrency` for backward compatibility with existing unit test mocks.
*   **Rationale**: Eliminates silent fallback overwrites in production DB, protects manual locked rates, and removes cross-feature imports between `admin` and `subscriptions`.

#### 5. `src/features/admin/server/financials/currencies.service.ts`, `src/features/admin/types/financial.types.ts`, `src/app/api/admin/financials/currencies/route.ts`, `src/app/api/admin/financials/currencies/sync/route.ts` (Modify)
*   **Type / Scope**: Admin Currency Management Backend
*   **Proposed Changes**:
    *   Include `decimals`, `nameEn`, `symbolEn`, `isRateLocked`, `fxRateSource`, and `fxRateUpdatedAt` in `AdminCurrencyItem`, `UpdateCurrencyInput`, `CreateCurrencyInput`, and Zod/validator checks (`decimals` restricted to `0 | 2 | 3`, rate `> 0`, finite).
    *   Execute `isBaseCurrency` switch inside `prisma.$transaction`: require target currency `isActive === true` and `exchangeRateToUSD > 0`, forbid deactivating the active base currency, clear old base flag before setting new one, log `UPDATE_BASE_CURRENCY` in `FinancialAuditLog`, and invalidate server currency catalog cache.
    *   Route `/api/admin/financials/currencies/sync` to `syncLiveExchangeRates` in `src/shared/server/currency-catalog.server.ts` and surface explicit `502`/`200` status when upstream sync fails or skips locked currencies.
*   **Rationale**: Enforces atomic official-currency switching and full admin governance over decimals and rate locks.

#### 6. `src/app/api/currencies/route.ts`, `src/app/api/subscriptions/plans/route.ts`, `src/features/subscriptions/server/public-plans.service.ts`, `src/features/subscriptions/server/live-exchange-rates.service.ts`, `src/features/subscriptions/server/currency-detector.service.ts` (Modify)
*   **Type / Scope**: Public Catalog APIs & Subscription Services
*   **Proposed Changes**:
    *   Update `GET /api/currencies` to return `baseCurrency: catalog.baseCurrency` (replacing hardcoded `"USD"`), `fxPivotCurrency: "USD"`, and `currencies` carrying `decimals`, localized symbol, `exchangeRateToUSD`, `fxRateUpdatedAt`, `fxRateSource`, and `isBaseCurrency` (stripping `autoDetectCountries` from public payloads).
    *   Include `detectedCurrency`, `baseCurrency`, and `currencies: PublicCurrencyDTO[]` directly in `GET /api/subscriptions/plans` so Pricing & Checkout pages avoid duplicate fetches.
    *   Convert `live-exchange-rates.service.ts` and `currency-detector.service.ts` into thin re-exports/delegates to `currency-catalog.server.ts` and `src/shared/lib/money/`.
*   **Rationale**: Aligns public API contracts with `CurrencyConfig.isBaseCurrency` and eliminates redundant client fetches.

#### 7. `src/features/payments/server/psp-webhook-parsers.service.ts`, `src/features/payments/server/settlement.service.ts`, `src/features/payments/server/nfc-capture.helper.ts`, `src/features/subscriptions/server/subscription-webhook-exec.helper.ts`, `src/features/payments/server/psp-refund.service.ts` (Modify)
*   **Type / Scope**: Payment Webhook Parsing, Fees & Refund Precision
*   **Proposed Changes**:
    *   Replace all `/ 100` calls in `extractWebhookAmountCurrency` (`psp-webhook-parsers.service.ts`) with `Number(fromMinorUnits(rawMinor, currency, decimalsOverride))`.
    *   Scale webhook underpay comparison tolerance dynamically (`10 ** -decimals`) across `subscription-webhook-exec.helper.ts`, `nfc-capture.helper.ts`, and recurring webhook verification.
    *   Convert `PaymentGateway.feeFixed` from `feeFixedCurrency` to order settlement currency inside `calculateCommerceSettlement` (`settlement.service.ts`) and round using `roundMoney`.
*   **Rationale**: Fixes live `JPY` rejection and `KWD`/`BHD` 10x over-credit bugs on inbound webhooks and gateway fee settlements.

#### 8. Checkout & Pricing Services (`src/features/subscriptions/server/subscription-checkout*.ts`, `src/features/products/server/bio-checkout*.ts`, `src/features/products/server/checkout-pricing.helper.ts`, `src/features/products/server/creator-coupon.service.ts`, `src/features/appointments/server/booking-*.ts`, `src/features/payments/server/booking-gateway.helper.ts`) (Modify)
*   **Type / Scope**: Transactional Checkout, Coupons & Quote Snapshots
*   **Proposed Changes**:
    *   Resolve buyer `displayCurrency` vs. selected gateway `settlementCurrency`: use `displayCurrency` directly when supported in `PaymentGateway.supportedCurrencies`; otherwise settle in resolved `supportedCurrencies` target (`baseCurrency -> product.currency -> supportedCurrencies[0]`) and verify optional client `expectedSettlementCurrency` / `expectedSettlementAmount` (returning `409 QUOTE_CHANGED` on drift).
    *   Convert fixed-amount `PromotionCoupon` / `CreatorCoupon` discounts from coupon `currency` into `settlementCurrency`, enforce ISO-4217 rounding, and persist `presentment*`, `settlement*`, `base*`, `fxRateApplied`, `fxSnapshotAt` plus `AppointmentBooking.currency` before PSP redirect.
    *   Remove hardcoded `"SAR"` / `"USD"` / `3.7508` fallbacks across subscription and booking checkout helpers.
*   **Rationale**: Ensures price integrity, eliminates silent checkout switches, and preserves immutable audit snapshots per transaction.

#### 9. Admin Analytics, Financial Overview, Bookings, & Creator Payouts (`src/features/admin/server/admin-analytics*.ts`, `src/features/admin/server/financials/overview.service.ts`, `src/features/admin/server/admin-bookings.service.ts`, `src/features/settings/server/payout-balance*.ts`, `src/features/settings/server/payouts.service.ts`, `src/features/settings/server/instant-payout.service.ts`, `src/features/affiliate/server/creator-affiliate-currency.helper.ts`, `src/features/analytics/server/revenue-funnel-math.helper.ts`) (Modify)
*   **Type / Scope**: Multi-Currency Reporting & Payout Ledger Integrity
*   **Proposed Changes**:
    *   Replace `toSar` / `createBalanceSarConverter` / `normalizeCommissionToSar` / `round2` with unified `convertMoney` projecting into `catalog.baseCurrency` (`reportingCurrency`), honoring stored transaction FX snapshots when present and falling back safely to current `specs` for legacy rows; replace unbounded platform-wide `AppointmentBooking.findMany` in `admin-analytics.service.ts` and `admin-bookings.service.ts` with currency-grouped queries.
    *   In `computeBalanceWithDb` and `payouts.service.ts`: normalize `PayoutRequest.amount` by `PayoutRequest.currency`, enforce `SAR` + Saudi IBAN strictly for `SARIE_INSTANT` (`instant-payout.service.ts`), support configured active payout currencies for `MANUAL` bank requests, and lock snapshot fields (`baseCurrency`, `baseAmount`, `fxRateApplied`) when creating payouts.
*   **Rationale**: Makes Admin MRR/GMV/Analytics genuinely reflect `isBaseCurrency` and prevents cross-currency over-payout or Saudi-rail violations.

#### 10. UI Components, Converter Widget & i18n (`src/shared/ui/CurrencyConverterWidget.tsx`, `src/features/admin/components/payments/...`, `src/features/settings/components/payouts/...`, `src/features/bio/components/BioStore*.tsx`, `src/features/landing/components/PricingCard.tsx`, `src/shared/i18n/dictionaries/*`) (Create / Modify)
*   **Type / Scope**: Frontend Admin, Creator Dashboard & Public Checkout UI + `ar`/`en`/`fr` Localization
*   **Proposed Changes**:
    *   Create `CurrencyConverterWidget.tsx` (reusable client calculator using live `PublicCurrencyDTO[]` with swap pairs, `decimals`-exact output, provenance badge, and non-binding estimate disclaimer).
    *   Update Admin UI (`CurrenciesSubTab.tsx`, `CurrenciesTable.tsx`, `CurrencyRateModal.tsx`, `NewCurrencyModal.tsx`, `PlanPricingMatrix.tsx`, `PlanPricingCard.tsx`): add `decimals`, `isRateLocked`, `nameEn`, `symbolEn`, explicit `1 USD = X` rate labels + cross-rate preview against `isBaseCurrency`, staleness warnings, base-switch impact confirmation, and dynamic plan currency tabs + embedded `CurrencyConverterWidget`.
    *   Update Creator Payouts UI (`PayoutsTab.tsx`, `PayoutBalanceCard.tsx`, `PayoutWithdrawModal.tsx`): display indicative `≈` total alongside native breakdown, explicit rail currency disclosure (`SAR` lock for SARIE vs manual payout currency selector), and `CurrencyConverterWidget`.
    *   Update Storefront & Pricing UI (`BioStoreCategoryTabs.tsx`, `BioStoreProductCard.tsx`, `PricingCard.tsx`, `pricing-card.utils.ts`): populate currency options from `currencies` API (retiring hardcoded arrays), initialize from `detectedCurrency`, mark pre-checkout conversions with `≈`, and render upfront dual-currency settlement disclosure whenever `displayCurrency !== settlementCurrency`.
    *   Add localized `ar`, `en`, `fr` strings (with `<bdi dir="ltr">` wrappers on numeric rates) covering rate provenance, staleness warnings, approximate pre-checkout estimates, and settlement currency disclosures.
*   **Rationale**: Eliminates Admin rate-entry confusion, buyer checkout surprises, and hardcoded UI currency arrays.

#### 11. Automated Tests (`tests/unit/` & `tests/integration/`) (Modify / Create)
*   **Type / Scope**: Unit & Integration Verification Coverage
*   **Proposed Changes**:
    *   Create `tests/unit/money-currency-engine.test.ts` validating `convertMoney` (`A -> A` identity, `JPY` 0-decimal, `KWD` 3-decimal, `HALF_UP`, invalid/negative input throws) and `formatMoney`.
    *   Update/extend `tests/unit/payout-nfc-analytics-hardening.test.ts`, `tests/unit/fix-wave-b-commerce-balance.test.ts`, `tests/integration/payment-webhooks.test.ts`, and `tests/integration/settings-api.test.ts` covering `fromMinorUnits` webhooks (`JPY` and `KWD`), `syncAllCurrencyRates` outage abort + `isRateLocked` skip, atomic `isBaseCurrency` flip under concurrency, checkout quote change `409`, `AppointmentBooking.currency` immutability, and currency-normalized `PayoutRequest` deductions.
*   **Rationale**: Guarantees zero regression on financial precision, webhook acceptance, and base-currency transitions.

---

### Verification Plan

*   **Schema & Migration Checks**:
    *   `npx prisma validate` exits `0` cleanly.
    *   `./scripts/check-migration-parity.sh` confirms clean migration parity after schema updates.
*   **Static Analysis, Types & Build**:
    *   `npx tsc --noEmit` exits `0` with zero TypeScript errors.
    *   `npm run lint -- --max-warnings 0` exits `0` with zero warnings or ESLint suppressions.
    *   `npm run build` succeeds cleanly for Next.js production output.
*   **Unit Tests (`npm run test:unit`)**:
    *   100% pass across all unit suites, explicitly verifying `A -> A` zero-drift, `0`/`2`/`3` ISO-4217 exponents (`JPY`/`SAR`/`KWD`), `fromMinorUnits` webhook tolerance, `isRateLocked` protection, and `syncAllCurrencyRates` outage safety.
*   **Integration Tests (`npm run test:integration`)**:
    *   100% pass across live DB suites covering atomic `isBaseCurrency` switch in PostgreSQL, `GET /api/currencies` dynamic `baseCurrency`, checkout gateway settlement snapshot preservation (`409` on rate drift), historical immutability across base switches, and normalized multi-currency `PayoutRequest` balance guards.

--------------------------------------------------------------------------------

*Drafted with EGM*
