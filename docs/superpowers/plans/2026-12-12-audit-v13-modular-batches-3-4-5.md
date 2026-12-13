# Audit v13 Modularity Remediation (Batches 3–5) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close every remaining structural gap identified in the Audit v13 Modularity Review (`src/shared/` dependency inversion, 12 hooks/context/utils calling `fetch()`, 123 non-server deep imports, inconsistent `server.ts` barrels, 60 direct-Prisma/16 oversized `route.ts` handlers, `245–250L` edge files, and 11 bidirectional feature cycles) while preserving 100% behavioral parity.

**Architecture:** Execute incrementally in 3 independently shippable and verifiable batches—**Batch 3** (Client Layer & Shared Dependency Inversion), **Batch 4** (Server Barrel Unification & Deep-Import Elimination), and **Batch 5** (Route Handler Slimming, Edge-File Splitting & Cycle Breaking)—backing every invariant with automated Vitest static-analysis guards so regressions cannot re-enter.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript 5, Prisma 6, Vitest 3, ESLint 9 (`--max-warnings 0`).

**Spec / Reference Documents:**
- [egm_comprehensive_audit_v13_modular.md](file:///home/ammar/.gemini/antigravity/brain/cb88b226-9a51-4538-a1bd-ae0b983c2ab3/egm_comprehensive_audit_v13_modular.md)
- [SKILL.md](file:///home/ammar/المشاريع/AN%20LINKS/skills/feature-modular-structure/SKILL.md)

## Global Constraints
- **Hard file size limit:** Zero `.ts`/`.tsx` files in `src/` or `prisma/` may exceed `250` lines (target `<= 150` lines where practical when splitting).
- **Strict layer separation:** Zero `fetch()` calls in `components/`, `pages`, `hooks/`, `context/`, or `utils/`—all browser network calls must reside in `features/*/services/*.client.ts` or `src/shared/lib/i18n.client.ts`.
- **Client/server barrel isolation:** Root `src/features/*/index.ts` and `src/shared/index.ts` MUST NEVER re-export `server/`, `db`, `crypto`, or server-only services (`tests/unit/barrel-isolation-and-hygiene.test.ts`).
- **One-way shared dependency:** `src/shared/**` MUST NEVER import from `@/features/**`.
- **Full verification gate before every batch commit:** `wc -l <= 250` && `npx prisma validate` && `npx tsc --noEmit` && `npm run lint -- --max-warnings 0` && `npm run test:unit` && `npm run build`.

## Review Focus
1. **Test compatibility on `shared/ui/phone`:** Multiple unit and integration tests (`phone-mockup-modular.test.ts`, `avatar-badge-customizer.test.tsx`, `link-preview-reflection.test.tsx`, `interactive-phone-components.test.tsx`, `profile-location.test.ts`) import `PhoneScreenContent` and `PhoneInteractiveLink` directly from `@/shared/ui` or `@/shared/ui/phone` without injecting props—keep those public exports working out of the box.
2. **Existing `vi.mock("@/features/...")` in tests:** Unit and integration tests mock old deep service paths (`@/features/admin/services/admin.service`, `@/features/ai/ai-copilot.service`, `@/features/analytics/services/...`); any physical file move MUST update affected test imports/mocks in the same task.
3. **Runtime HTTP parity in Hooks & `I18nProvider`:** Several hooks use `AbortController` (`useNfcCardStudio.ts` / `nfc-canvas-export.utils.ts`), `cache: "no-store"` (`auth-ui.utils.ts`), or silent `.catch(() => {})` (`useDashboardPlan.ts`, `I18nProvider.tsx`); client service wrappers must forward optional `AbortSignal` and `RequestInit` intact.
4. **No SSR-to-client bundle leaks during Batch 4 barrel consolidation:** Converting `src/app/` deep imports to `@/features/<feat>` must separate client-safe imports (`@/features/<feat>`) from server-only imports (`@/features/<feat>/server`) so client components never pull Prisma or `node:crypto`.
5. **Preserve API response shapes when thinning `route.ts`:** Moving validation/orchestration from `route.ts` into feature `server/*.service.ts` must return identical status codes, `NextResponse` JSON payloads, cookies, and headers.

---

# Batch 3 — Client Layer Purity, `shared/` Inversion & Guard Hardening

### Task 3.1: Eliminate `src/shared/` -> `@/features/*` Dependency Inversion
**Files:**
- Inspect/Move pure cross-feature UI/utils into `src/shared/`:
  - Move theme resolution helpers used by `appearance`, `bio`, `landing`, and `PhoneScreenContent` into `src/shared/utils/theme-styles.ts` (keeping `export * from "@/shared/utils/theme-styles"` in `src/features/appearance/index.ts` so existing `@/features/appearance` callers never break).
  - Move `media-embed` (`extractYouTubeEmbedUrl`, `extractSpotifyEmbedUrl`, `detectAutoLinkType`, `getLinkTypeLabel`) and `link-schedule` (`isLinkWithinSchedule`) pure utilities used across `links`, `bio`, and `PhoneScreenContent`/`PhoneInteractiveLink` into `src/shared/utils/media-embed.ts` and `src/shared/utils/link-schedule.ts` (with backwards-compatible re-exports in `features/links/index.ts` and `features/bio/index.ts`).
  - Extract pure presentational badge (`ProfileBadgeRenderer`) and phone bento card (`PhoneBentoLinkCard`) into `src/shared/ui/phone/` (and re-export `ProfileBadgeRenderer` from `features/bio/index.ts`).
- Modify:
  - `src/shared/ui/phone/PhoneScreenContent.tsx` (also trim `< 220L` by splitting helper sub-renders cleanly, removing edge `250L` pressure)
  - `src/shared/ui/phone/PhoneInteractiveLink.tsx`
- Test: `tests/unit/phone-mockup-modular.test.ts`, `tests/unit/interactive-phone-components.test.tsx`, `tests/unit/audit-v12-modular-structure.test.ts`

- [ ] **Step 1:** Read `src/features/appearance/` theme-styles exports, `src/features/links/utils/media-embed.ts`, `src/features/bio/utils/link-schedule.ts`, `src/features/bio/components/profile/ProfileBadgeRenderer.tsx`, and `src/features/bio/components/BentoLinkCard.tsx` to verify pure dependencies.
- [ ] **Step 2:** Move pure helpers/presentational pieces into `src/shared/` and add compatibility re-exports inside `features/appearance`, `features/links`, and `features/bio`.
- [ ] **Step 3:** Update `PhoneScreenContent.tsx` and `PhoneInteractiveLink.tsx` imports to zero `@/features/*` imports; split `PhoneScreenContent.tsx` below 200 lines if needed.
- [ ] **Step 4:** Add static guard in `tests/unit/audit-v12-modular-structure.test.ts` asserting `0` imports of `@/features/` anywhere inside `src/shared/**`.
- [ ] **Step 5:** Run phone & modular unit tests (`npx vitest run tests/unit/phone-mockup-modular.test.ts tests/unit/interactive-phone-components.test.tsx tests/unit/audit-v12-modular-structure.test.ts`).

---

### Task 3.2: Isolate `fetch()` from Admin Console Hook & Relocate `store-checkout.client.ts`
**Files:**
- Modify: `src/features/admin/services/admin-ops.client.ts` (or create `src/features/admin/services/admin-console.client.ts` <= 160L)
- Modify: `src/features/admin/index.ts` (export new client functions)
- Modify: `src/features/admin/hooks/useAdminConsole.ts` (replace all `14` inline `fetch()` calls at lines `53–58, 84, 141, 155, 168, 178, 193, 208, 214` with client service calls; trim below `180L`)
- Move: `src/features/bio/utils/store-checkout.client.ts` → `src/features/bio/services/store-checkout.client.ts`
- Modify: `src/features/bio/index.ts`, `src/features/bio/components/BioDigitalStoreCard.tsx`, and any test importing `bio/utils/store-checkout.client`
- Test: `tests/unit/admin-analytics-and-quotas.test.tsx`, `tests/unit/audit-v12-modular-structure.test.ts`

- [ ] **Step 1:** Read `src/features/admin/hooks/useAdminConsole.ts` completely and create `src/features/admin/services/admin-console.client.ts` covering analytics, users query/role/suspend/delete/location, sessions list/revoke, settings load/save, reports list/update, and links count.
- [ ] **Step 2:** Refactor `useAdminConsole.ts` to call `admin-console.client.ts` exclusively while preserving `Abort`/race safety and exact error handling.
- [ ] **Step 3:** Move `src/features/bio/utils/store-checkout.client.ts` to `src/features/bio/services/store-checkout.client.ts`, export from `src/features/bio/index.ts`, and update `BioDigitalStoreCard.tsx` import.
- [ ] **Step 4:** Verify with `npx tsc --noEmit` and relevant Vitest suites.

---

### Task 3.3: Extract Remaining `fetch()` Calls from All Hooks, Contexts & Utils (`11` files)
**Files:**
- Extend `src/features/auth/services/auth-flows.client.ts` + update:
  - `src/features/auth/hooks/useUsernameAvailability.ts` (`1x fetch`)
  - `src/features/auth/utils/auth-ui.utils.ts` (`1x fetch("/api/auth/session")`)
- Extend `src/features/dashboard/services/dashboard.client.ts` (`fetchDashboardPreviewData`, `updateDashboardProfileClient`) + update:
  - `src/features/dashboard/context/PreviewContext.tsx` (`2x fetch`)
  - `src/features/dashboard/hooks/useDashboardActions.ts` (`1x fetch`)
  - `src/features/dashboard/hooks/useDashboardPlan.ts` (`1x fetch` — reuse `fetchCurrentSubscriptionClient` or export cleanly)
- Extend `src/features/nfc-card/services/nfc-card.client.ts` (`fetchNfcStudioState`, `saveNfcStudioCard`, `fetchCorsImageBlob`) + update:
  - `src/features/nfc-card/hooks/useNfcCardStudio.ts` (`2x fetch`)
  - `src/features/nfc-card/utils/nfc-canvas-export.utils.ts` (`1x fetch` with `AbortController` signal support)
- Create `src/features/settings/services/settings-billing.client.ts` + export in `src/features/settings/index.ts` + update:
  - `src/features/settings/hooks/useSettingsPayouts.ts` (`3x fetch`)
  - `src/features/settings/hooks/useSettingsSubscription.ts` (`2x fetch`)
- Create `src/features/subscriptions/services/subscriptions.client.ts` + export in `src/features/subscriptions/index.ts` + update:
  - `src/features/subscriptions/hooks/useSubscriptionCheckout.ts` (`2x fetch` + trim below 210L)
- Create `src/shared/lib/locale.client.ts` (`persistLocalePreference`) + update:
  - `src/shared/i18n/context/I18nProvider.tsx` (`1x fetch`)
- Test: Extend `tests/unit/audit-v12-modular-structure.test.ts` to assert **zero `fetch()` calls** across ALL client layers (`components/`, `hooks/`, `context/`, `utils/`, `src/app/**/*.tsx`).

- [ ] **Step 1:** Implement client service functions for `auth`, `dashboard`, `nfc-card`, `settings`, `subscriptions`, and `shared/lib/locale.client.ts`.
- [ ] **Step 2:** Update all 11 hooks/contexts/utils to delegate to their client services.
- [ ] **Step 3:** Update `tests/unit/audit-v12-modular-structure.test.ts` guards (enforce `0` non-service `fetch()` in client code, `0` `@/features/` imports in `src/shared/`, `0` `*.client.ts` outside `services/` or `shared/lib/`).
- [ ] **Step 4:** Run full verification gate (`wc -l`, `prisma validate`, `tsc`, `eslint --max-warnings 0`, `npm run test:unit`, `npm run build`) and commit Batch 3 (`refactor(modular): eliminate shared dependency inversion and hook/util fetch calls`).

---

# Batch 4 — Server Barrel Unification & Deep-Import Elimination

### Task 4.1: Standardize Server Folder Placement & Complete `server.ts` Coverage (`26/26` features)
**Files:**
- Relocate root stray file: `src/features/ai/ai-copilot.service.ts` → `src/features/ai/server/ai-copilot.service.ts`
- Move/consolidate server-side `*.service.ts` files currently sitting in `services/` alongside `*.client.ts` (for features where mixing occurs: `admin`, `analytics`, `appointments`, `auth`, `bio`, `domains`, `newsletter`, `nfc-card`, `payments`, `subscriptions`, `webhooks`) into `server/` cleanly, updating all internal references and creating/completing `server.ts` entry barrels across all features that own server logic (`ai`, `auth`, `courses`, `crm`, `links`, `newsletter`, `nfc-card`, `notifications`, `orders`, `products`, `scarcity`, `settings`, `social-commerce`).
- Update `tests/unit/barrel-isolation-and-hygiene.test.ts` (`expectedServerBarrels` + `forbiddenBarrelExports` patterns + any affected test mocks listed in the pre-plan audit).

- [ ] **Step 1:** Relocate `src/features/ai/ai-copilot.service.ts` -> `src/features/ai/server/ai-copilot.service.ts`, add `src/features/ai/server.ts`, and update its `src/` and `tests/` callers.
- [ ] **Step 2:** Move server-only services (`admin.service.ts`, `oauth-settings.service.ts`, `analytics*.service.ts`, `tracking.service.ts`, `email-verification.service.ts`, `password-reset.service.ts`, `profile.service.ts`, `gated-media.service.ts`, `media-kit.service.ts`, `social-counter.service.ts`, `nfc-card.service.ts`, `nfc-scan.service.ts`, `psp-*.service.ts`, `settlement.service.ts`, etc.) into their feature `server/` subdirectories and export them via each feature's `server.ts` barrel.
- [ ] **Step 3:** Add missing `server.ts` barrels for remaining server-backed features (`auth`, `courses`, `crm`, `links`, `newsletter`, `nfc-card`, `notifications`, `orders`, `products`, `scarcity`, `settings`, `social-commerce`).
- [ ] **Step 4:** Update `tests/` imports & `vi.mock(...)` targets (all ~35 flagged test files) and verify `npx vitest run tests/unit/barrel-isolation-and-hygiene.test.ts`.

---

### Task 4.2: Rewrite All `src/app/` Deep Imports (`105`) to Feature Barrels
**Files:**
- Modify `src/app/**/page.tsx`, `src/app/**/layout.tsx`, and `src/app/api/**/route.ts` across all `105` non-barrel imports (`admin` 27x, `bio` 12x, `auth` 11x, `analytics` 9x, `nfc-card` 8x, `payments` 7x, `ai`/`links`/`webhooks` 4x, etc.).
- Ensure UI/page files only import client/component/type exports from `@/features/<feat>`, and API/Server Components import server helpers exclusively from `@/features/<feat>/server`.

- [ ] **Step 1:** Verify each target feature `index.ts` exports all required UI components, client hooks, validators, and DTO types referenced by `src/app/`.
- [ ] **Step 2:** Rewrite all `105` deep imports in `src/app/` to `@/features/<feat>` or `@/features/<feat>/server`.
- [ ] **Step 3:** Run `npx tsc --noEmit` and inspect `next build` bundle analyzer output to guarantee zero server-module leaks into client chunks.

---

### Task 4.3: Eliminate All `14` Cross-Feature Internal Deep Imports & Add Guard
**Files:**
- Modify the `14` cross-feature callers (`invoices.service.ts`, `ai-copilot.service.ts`, `booking-capture.service.ts`, `booking-late-refund.helper.ts`, `booking-notifications.service.ts`, `slot-locker.service.ts`, `credentials-authorize.helper.ts`, `dynamic-auth.ts`, `oauth-provision.service.ts`, `nfc-refund.service.ts`, `order-refund.service.ts`, `bio-checkout.helper.ts`, `order-bump.service.ts`, `profile.service.ts`) to import only via `@/features/<target>/server` or `@/features/<target>`.
- Extend `tests/unit/audit-v12-modular-structure.test.ts` with automated static guards asserting:
  - `0` cross-feature deep imports (`@/features/<other>/<subpath>` except `/server`)
  - `0` `src/app/` deep imports into `@/features/<feat>/<internal>` (except `/server`).

- [ ] **Step 1:** Refactor the `14` feature-to-feature imports to use public barrels (`index.ts` / `server.ts`).
- [ ] **Step 2:** Add Vitest static guard tests for deep imports and `server.ts` compliance.
- [ ] **Step 3:** Run full verification gate (`wc -l`, `prisma validate`, `tsc`, `eslint --max-warnings 0`, `npm run test:unit`, `npm run build`) and commit Batch 4 (`refactor(modular): unify server barrels and enforce public feature entry points`).

---

# Batch 5 — Route Handler Slimming, Edge-File Splitting & Cycle Breaking

### Task 5.1: Slim Top `16` Oversized API Route Handlers (`>= 170L`) & Direct-Prisma Routes (`60` routes)
**Files (Prioritized Wave A — `>= 200L` routes first, then Wave B `170–199L` + remaining high-churn direct-Prisma routes):**
- `src/app/api/links/route.ts` (`247L`) ↔ `src/features/links/server/links-mutation.service.ts`
- `src/app/api/settings/webhooks/route.ts` (`242L`) ↔ `src/features/webhooks/server/creator-webhooks-api.service.ts`
- `src/app/api/subscriptions/checkout/route.ts` (`240L`) ↔ `src/features/subscriptions/server/checkout-orchestrator.service.ts`
- `src/app/api/links/[id]/route.ts` (`239L`) ↔ `src/features/links/server/link-item-api.service.ts`
- `src/app/api/nfc-card/orders/route.ts` (`231L`) ↔ `src/features/nfc-card/server/nfc-orders-api.service.ts`
- `src/app/api/bio/[username]/checkout/route.ts` (`228L`) ↔ `src/features/products/server/bio-checkout.service.ts`
- `src/app/api/bio/[username]/appointments/book/route.ts` (`228L`) ↔ `src/features/appointments/server/public-booking.service.ts`
- `src/app/api/bio/bookings/[id]/route.ts` (`226L`) ↔ `src/features/appointments/server/manage-booking.service.ts`
- `src/app/api/og/[username]/route.tsx` (`216L`) ↔ `src/features/bio/server/og-profile.service.ts`
- `src/app/api/admin/payouts/route.ts` (`211L`) ↔ `src/features/admin/server/admin-payouts.service.ts`

- [ ] **Step 1:** For each oversized route, move Prisma queries, transaction orchestration, rate-limiting/quota calculations, and business rules into a focused single-responsibility `server/*.service.ts` function returning typed DTO/Result or throwing `ServiceError`, leaving `route.ts` strictly responsible for auth check, Zod parsing, calling the service, and mapping `NextResponse` (`< 90L` per `route.ts`).
- [ ] **Step 2:** Systematically migrate remaining direct-`prisma.*` API routes (starting with `auth/`, `bio/`, `analytics/`, `appointments/`, `admin/`, `links/`) into their owning feature's `server/` layer.
- [ ] **Step 3:** Run full API/unit & integration suites for each migrated domain after every group of 5 routes.

---

### Task 5.2: Split `240–250L` Boundary Files Toward `<= 150–180L` Target
**Files (19 critical edge files currently at `240–250L`):**
- UI Components: `CourseCurriculumEditor.tsx` (`249L`), `BioPageContent.tsx` (`248L`), `CustomDomainCard.tsx` (`247L`), `CreatorOrdersStudio.tsx` (`246L`), `BookingClientForm.tsx` (`245L`), `RegisterForm.tsx` (`244L`), `ProfileCard.tsx` (`243L`), `LinkCardItem.tsx` (`240L`), `PricingBannerSection.tsx` (`240L`).
- Server & Infra: `two-factor.service.ts` (`250L`), `subscription-checkout.helper.ts` (`249L`), `oauth-settings.service.ts` (`249L`), `prisma/seed.ts` (`249L`), `webhook-lifecycle.service.ts` (`248L`), `auth-callbacks.helper.ts` (`246L`), `social-autodm.service.ts` (`245L`), `checkout-fulfillment.service.ts` (`245L`), `slot-locker.service.ts` (`245L`), `booking-capture.service.ts` (`245L`), `creator-affiliate-conversion.helper.ts` (`245L`), `src/middleware.ts` (`241L`).
- Oversized Pages: `src/app/(admin)/admin/page.tsx` (`204L`), `src/app/(auth)/reset-password/page.tsx` (`200L`), `src/app/(auth)/verify-email/page.tsx` (`196L`), `src/app/(dashboard)/dashboard/appearance/page.tsx` (`192L`) → extract view shells into `features/*/components/` so `page.tsx` files remain thin route compositions (`< 80L`).

- [ ] **Step 1:** Split UI forms/cards above `220L` into focused sub-components (e.g., field group, action bar, dialog body) inside the same feature folder.
- [ ] **Step 2:** Split `240–250L` server helpers and `prisma/seed.ts` orchestration steps into cohesive <=150L helper modules.
- [ ] **Step 3:** Thin `admin/page.tsx` and auth/dashboard page shells into feature screen components.

---

### Task 5.3: Break `11` Bidirectional Feature Cycles & Add Cycle Guard
**Target pairs:** `('admin', 'auth')`, `('admin', 'subscriptions')`, `('appearance', 'bio')`, `('appointments', 'payments')`, `('appointments', 'bio')`, `('auth', 'settings')`, `('bio', 'links')`, `('landing', 'subscriptions')`, `('orders', 'products')`, `('orders', 'payments')`, `('payments', 'products')`.

**Resolution strategy (layered DAG hierarchy):**
1. Extract shared domain contracts/constants/types causing mutual loops (`orders <-> products <-> payments`, `appointments <-> bio`, `appearance <-> bio`, `landing <-> subscriptions`, `admin <-> auth`) into `@/shared/types/*` or leaf domain modules (`payments` / `subscriptions` plans lookup decoupled from `admin`).
2. Split orchestration consumers (`appointments` booking capture, `admin` session/auth checks) from reverse provider lookups (`auth` using `admin` only for OAuth config → extract neutral `@/features/auth` / `@/shared/server/oauth-provider-config` loader so `auth` never depends on `admin`).
3. Add bidirectional-cycle static test inside `tests/unit/audit-v12-modular-structure.test.ts` asserting `0` 2-way cycles across `src/features/*`.
4. Run full verification gate (`wc -l <= 200` / `<= 250`, `prisma validate`, `tsc`, `eslint --max-warnings 0`, `npm run test:unit`, `npm run test:integration`, `npm run build`) and commit Batch 5 (`refactor(modular): thin route handlers, split boundary files, and break feature cycles`).
