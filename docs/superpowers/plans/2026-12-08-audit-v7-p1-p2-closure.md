# Audit v7 (P1 + P2 Closure & Launch Hardening) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close every remaining P1 and P2 finding from Audit v7 (`egm_comprehensive_audit_v7.md`) on branch `fix/audit-v5-hardening` inside `.worktrees/audit-v5-hardening`—securing `prisma/seed.ts` against production credential overwrites, wiring CI E2E verification, eliminating all `288` hardcoded Arabic API error strings across `81` API routes, Edge middleware, and `rate-limiter.ts`, tightening `next.config.ts` image domains and Edge CSP headers, and localizing `manifest.ts`.

**Architecture:** Extract pure, tiny, Edge-safe and Node-safe i18n copy helpers under `src/shared/i18n/utils/` (`<= 220` lines per file) and Edge middleware helpers under `src/features/auth/server/` (`<= 120` lines per file) so neither `src/middleware.ts` (`250` lines) nor `edge-middleware.helper.ts` (`239` lines) nor `prisma/seed.ts` (`246` lines) breaches the 250-line ceiling. Guard production seeding cleanly via an isolated `prisma/seed-guard.helper.ts`, tighten Next/Edge security policies safely, and enforce zero unlocalized `NextResponse.json` strings in CI/verification.

**Tech Stack:** Next.js 15 App Router, TypeScript 5, Prisma 6, NextAuth v4, Vitest, Upstash Redis REST, GitHub Actions CI.

**Spec:** `egm_comprehensive_audit_v7.md` (`/home/ammar/.gemini/antigravity/brain/cb88b226-9a51-4538-a1bd-ae0b983c2ab3/egm_comprehensive_audit_v7.md`)

## Global Constraints

- Execute all edits, tests, and builds inside `/home/ammar/المشاريع/AN LINKS/.worktrees/audit-v5-hardening` on branch `fix/audit-v5-hardening`.
- Strict modular file cap (`skills/feature-modular-structure/SKILL.md`): EVERY `src/**/*.ts` and `src/**/*.tsx` file MUST stay `<= 250` lines (`LC_ALL=C find src -type f \( -name '*.ts' -o -name '*.tsx' \) -exec wc -l {} + | awk '$2 != "total" && $1 > 250 {print; bad=1} END {exit bad}'`).
- Strict RED -> GREEN TDD per task: write failing unit tests first, observe failure, implement minimal modular fix, observe pass, commit cleanly.
- Every task must keep `npx prisma validate`, `npx tsc --noEmit`, `npm run lint -- --max-warnings 0`, and targeted/full `vitest` suites completely green.
- All user-visible/API/edge responses must resolve `NEXT_LOCALE` (with `anlinks_locale` and `Accept-Language` fallback) and support `"ar"`, `"en"`, and `"fr"` cleanly via `resolveApiLocale` / Edge equivalent.
- Never merge to `main` or force-push without explicit user confirmation.

## Review Focus

- **Production Seed Overwrite (`prisma/seed.ts`):** Running `npm run seed` when `NODE_ENV === "production"` (without `ALLOW_PRODUCTION_SEED="true"`) must fail closed before touching Prisma; even in non-production, existing `admin@anlinks.dev` must not have its `passwordHash` overwritten unless `RESET_SEED_PASSWORDS === "true"` or the user does not exist yet.
- **Edge Runtime Compatibility (`src/middleware.ts` & `edge-locale.helper.ts`):** Edge helpers MUST NOT import Node-only modules (`crypto`, `fs`, `@prisma/client`), and must keep `src/middleware.ts <= 250` and `edge-middleware.helper.ts <= 250`.
- **Rate Limiter Backward Compatibility (`enforceRateLimitAsync`):** Existing callers that inspect `json.error` and `Retry-After` / `429` status still receive HTTP `429` with `Retry-After`, but error strings change cleanly when `NEXT_LOCALE`/`anlinks_locale`/`Accept-Language` selects `en` or `fr`.
- **Trusted Image Hosts & Dev HMR (`next.config.ts` & `edge-csp.helper.ts`):** Tightening `images.remotePatterns` must still permit `S3_PUBLIC_URL` / `R2_PUBLIC_URL` custom hostnames configured in env, `avatars.githubusercontent.com`, `lh3.googleusercontent.com`, `*.public.blob.vercel-storage.com`, and platform `APP_URL` without breaking creator avatars or Next.js build; CSP must drop `'unsafe-eval'` in `NODE_ENV === "production"` while retaining it only in `development` if needed by React Refresh / Next dev.
- **Zero Residual Hardcoded Arabic API JSON (`src/app/api/`):** Final grep check `grep -rlE 'NextResponse\.json.*[ء-ي]' src/app/api/` must return empty (`0` files), while preserving exact JSON response field shapes (`success`, `error`, `message`, `code`, HTTP status) expected by existing tests and frontend hooks.

---

### Task 1: Seed Production Guard (`P1-1`) & CI Live E2E Gate (`P1-2`)

**Files:**
- Create: `prisma/seed-guard.helper.ts`
- Modify: `prisma/seed.ts:16-46`
- Modify: `.github/workflows/ci.yml:46-65`
- Test: `tests/unit/audit-v7-seed-and-ci-guard.test.ts`

**Interfaces:**
- Produces (`prisma/seed-guard.helper.ts`):
  - `assertSeedAllowed(env?: NodeJS.ProcessEnv): void`
  - `shouldOverwriteSeedPasswords(env?: NodeJS.ProcessEnv): boolean`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/audit-v7-seed-and-ci-guard.test.ts` verifying:
- `assertSeedAllowed({ NODE_ENV: "production" })` throws an explicit error blocking accidental production seed.
- `assertSeedAllowed({ NODE_ENV: "production", ALLOW_PRODUCTION_SEED: "true" })` succeeds.
- `assertSeedAllowed({ NODE_ENV: "development" })` succeeds.
- `shouldOverwriteSeedPasswords({ NODE_ENV: "development" })` returns `false` unless `RESET_SEED_PASSWORDS === "true"`, preventing silent overwrite of customized local/staging passwords.
- Read `.github/workflows/ci.yml` and assert it includes a step verifying `npm run test:e2e` against a running built server (with `DATABASE_URL`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/audit-v7-seed-and-ci-guard.test.ts`
Expected: FAIL (`Cannot find module '.../prisma/seed-guard.helper'`).

- [ ] **Step 3: Implement `prisma/seed-guard.helper.ts` and wire into `prisma/seed.ts` & `.github/workflows/ci.yml`**

1. Create `prisma/seed-guard.helper.ts` (`<= 45` lines):
   - `assertSeedAllowed(env = process.env)`: throws `new Error("Refusing to run prisma seed in production without ALLOW_PRODUCTION_SEED=true")` when `env.NODE_ENV === "production" && env.ALLOW_PRODUCTION_SEED !== "true"`.
   - `shouldOverwriteSeedPasswords(env = process.env)`: returns `env.RESET_SEED_PASSWORDS === "true"`.
2. Modify `prisma/seed.ts` (`<= 250` lines — do NOT exceed 250 lines!):
   - Call `assertSeedAllowed();` at the top of `main()`.
   - In `admin` and demo client `upsert` `update` clauses, conditionally spread `...(shouldOverwriteSeedPasswords() ? { passwordHash: adminHash } : {})` so existing accounts are never silently reset to default passwords (`Admin@123456` / `Client@123456`) unless explicitly requested.
3. Update `.github/workflows/ci.yml`:
   - After `Production Build Verification`, add an **E2E Smoke Verification** step that starts `NODE_OPTIONS="--no-network-family-autoselection --dns-result-order=ipv4first" npm run start &` in background, waits for `http://localhost:3000/api/health`, executes `npm run test:e2e`, and kills the background server in an `always()` cleanup or `trap` inside the step.

- [ ] **Step 4: Run test and line-cap check to verify they pass**

Run:
`npx vitest run tests/unit/audit-v7-seed-and-ci-guard.test.ts && npx tsc --noEmit && wc -l prisma/seed.ts prisma/seed-guard.helper.ts`
Expected: All assertions PASS, `tsc` exits `0`, `prisma/seed.ts <= 250` lines.

- [ ] **Step 5: Commit**

```bash
git add prisma/seed-guard.helper.ts prisma/seed.ts .github/workflows/ci.yml tests/unit/audit-v7-seed-and-ci-guard.test.ts
git commit -m "fix(security,ci): guard prisma seed against production overwrite and run e2e smoke in ci"
```

---

### Task 2: Localize `rate-limiter.ts`, Edge Middleware (`401`/`503`), and Public Visitor/Buyer APIs (`P1-3 Core`)

**Files:**
- Create: `src/features/auth/server/edge-locale.helper.ts`
- Create: `src/shared/i18n/utils/public-api-i18n.ts`
- Modify: `src/shared/lib/rate-limiter.ts:75-182`
- Modify: `src/middleware.ts:125,150-162`
- Modify: `src/features/auth/server/edge-middleware.helper.ts:191-204`
- Modify: public `/api/bio/*`, `/api/library/*`, `/api/learn/*`, `/api/orders/recovery`, `/api/orders/[id]/refund`, `/api/products/download/[productId]` route files (16 routes listed below)
- Test: `tests/unit/audit-v7-public-api-and-edge-i18n.test.ts`

**Interfaces:**
- Produces (`src/features/auth/server/edge-locale.helper.ts`):
  - `resolveEdgeLocale(request: Request | NextRequest): "ar" | "en" | "fr"`
  - `getEdgeAuthErrorCopy(locale: "ar" | "en" | "fr"): { unauthorized: string; sessionRevoked: string; requires2fa: string; maintenanceTitle: string; maintenanceDefault: string; maintenanceHtmlTitle: string }`
- Produces (`src/shared/i18n/utils/public-api-i18n.ts`):
  - `getPublicApiCopy(locale: Locale)` — centralized `ar`/`en`/`fr` strings for rate-limit `429`, storefront checkout, appointment booking/slots, reviews, sponsor inquiry, verify/unlock link-media, library/learn access, download, and buyer order recovery/refund errors.

- [ ] **Step 1: Write the failing test**

Create `tests/unit/audit-v7-public-api-and-edge-i18n.test.ts`:
- Assert `enforceRateLimit` and `enforceRateLimitAsync` return English `429` JSON `error` when `Cookie: NEXT_LOCALE=en` and French when `Cookie: NEXT_LOCALE=fr`.
- Assert `createMaintenanceResponse("/dashboard", undefined, "en")` and `createMaintenanceResponse("/api/profile", undefined, "fr")` render localized `dir="ltr"` HTML / localized API JSON.
- Assert `middleware` returns English `"Unauthorized"` (`401`) on unauthenticated `/api/profile` with `NEXT_LOCALE=en`.
- Assert public `/api/bio/[username]/checkout` (`404`/`400`), `/api/bio/[username]/appointments/book` (`400`), and `/api/library/orders` (`401`/`400`) return English error strings under `NEXT_LOCALE=en` and French under `NEXT_LOCALE=fr` with zero Arabic characters.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/audit-v7-public-api-and-edge-i18n.test.ts`
Expected: FAIL (English/French requests still receive hardcoded Arabic strings).

- [ ] **Step 3: Implement Edge, Rate Limiter, and Public API localization**

1. Create `src/features/auth/server/edge-locale.helper.ts` (`<= 90` lines, Edge-safe):
   - Reads `NEXT_LOCALE` then legacy `anlinks_locale` then `Accept-Language`, defaulting to `"ar"`.
   - Exports `getEdgeAuthErrorCopy(locale)` with `"ar" | "en" | "fr"` translations.
2. Update `src/features/auth/server/edge-middleware.helper.ts` (`<= 250` lines) & `src/middleware.ts` (`<= 250` lines):
   - Pass `locale = resolveEdgeLocale(request)` into `createMaintenanceResponse(pathname, maintenance.message, locale)` and return `getEdgeAuthErrorCopy(locale).{unauthorized,sessionRevoked,requires2fa}` for `401` JSON responses.
3. Update `src/shared/lib/rate-limiter.ts` (`<= 210` lines):
   - Use `resolveApiLocale(request)` + `getPublicApiCopy(locale).rateLimited` inside both `enforceRateLimit` and `enforceRateLimitAsync`.
4. Create `src/shared/i18n/utils/public-api-i18n.ts` (`<= 220` lines) and localize all 16 public/buyer routes:
   - `src/app/api/bio/[username]/appointments/book/route.ts`
   - `src/app/api/bio/[username]/appointments/slots/route.ts`
   - `src/app/api/bio/[username]/checkout/route.ts`
   - `src/app/api/bio/[username]/checkout/claim/route.ts`
   - `src/app/api/bio/[username]/checkout/validate-coupon/route.ts`
   - `src/app/api/bio/[username]/reviews/route.ts`
   - `src/app/api/bio/[username]/sponsor-inquiry/route.ts`
   - `src/app/api/bio/verify-link/route.ts`
   - `src/app/api/bio/unlock-media/route.ts`
   - `src/app/api/bio/bookings/[id]/route.ts`
   - `src/app/api/library/orders/route.ts`
   - `src/app/api/library/request/route.ts`
   - `src/app/api/learn/[productId]/route.ts`
   - `src/app/api/orders/recovery/route.ts`
   - `src/app/api/orders/[id]/refund/route.ts`
   - `src/app/api/products/download/[productId]/route.ts`
   *(Note: if any route already approaches `250` lines, extract pure helpers into `src/features/**/server/` or share `public-api-i18n`.)*

- [ ] **Step 4: Run targeted & regression tests**

Run:
`npx vitest run tests/unit/audit-v7-public-api-and-edge-i18n.test.ts tests/unit/psp-refund-and-webhook-scoping.test.ts tests/unit/middleware-and-headers.test.ts tests/unit/auth-stepup-and-honest-ux.test.tsx && npx tsc --noEmit`
*(Run any matching middleware/rate-limit/checkout existing unit test files too.)*
Expected: PASS, zero files `> 250` lines.

- [ ] **Step 5: Commit**

```bash
git add src/features/auth/server/edge-locale.helper.ts src/features/auth/server/edge-middleware.helper.ts src/middleware.ts src/shared/lib/rate-limiter.ts src/shared/i18n/utils/public-api-i18n.ts src/app/api/bio/ src/app/api/library/ src/app/api/learn/ src/app/api/orders/ src/app/api/products/download/ tests/unit/audit-v7-public-api-and-edge-i18n.test.ts
git commit -m "fix(i18n): localize edge auth/maintenance, rate limiter 429, and public buyer/bio APIs"
```

---

### Task 3: Localize Creator Studio, Settings & Admin API Responses (`P1-3 Remainder`)

**Files:**
- Create: `src/shared/i18n/utils/studio-api-i18n.ts` (`<= 220` lines)
- Create: `src/shared/i18n/utils/settings-api-i18n.ts` (`<= 220` lines)
- Create: `src/shared/i18n/utils/admin-api-i18n.ts` (`<= 220` lines)
- Modify: remaining routes from `src/app/api/` flagged by `grep -rlE 'NextResponse\.json.*[ء-ي]' src/app/api/`:
  - **Studio/Commerce (`28` routes):** `api/affiliate/*` (2), `api/analytics/route.ts`, `api/appointments/*` (9), `api/courses/[productId]/curriculum/route.ts`, `api/crm/customers/route.ts`, `api/dashboard/summary/route.ts`, `api/links/route.ts`, `api/links/[id]/route.ts`, `api/nfc-card/*` (2), `api/notifications/*` (2), `api/orders/route.ts`, `api/platforms/route.ts`, `api/products/route.ts`, `api/products/[id]/route.ts`, `api/products/[id]/guide/route.ts`, `api/products/ai-generate/route.ts`, `api/products/coupons/route.ts`, `api/products/vault/upload/route.ts`, `api/profile/route.ts`, `api/profile/custom-domain/route.ts`
  - **Settings/Auth/Webhooks (`20` routes):** `api/auth/sessions*` (2), `api/auth/verify-oauth-2fa/route.ts`, `api/settings/*` (16), `api/webhooks/social-commerce/[platform]/route.ts`
  - **Admin (`13` routes):** `api/admin/bookings/route.ts`, `api/admin/financials/transactions/route.ts`, `api/admin/notifications/**` (2), `api/admin/payouts/route.ts`, `api/admin/platforms/[id]/route.ts`, `api/admin/reports/[id]/route.ts`, `api/admin/sessions/**` (2), `api/admin/settings/route.ts`, `api/admin/users/[id]/{location,role,suspend}/route.ts` (3)
- Test: `tests/unit/audit-v7-studio-and-admin-api-i18n.test.ts`

**Interfaces:**
- Produces (`studio-api-i18n.ts`, `settings-api-i18n.ts`, `admin-api-i18n.ts`):
  - `getStudioApiCopy(locale: Locale)`
  - `getSettingsApiCopy(locale: Locale)`
  - `getAdminApiCopy(locale: Locale)`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/audit-v7-studio-and-admin-api-i18n.test.ts`:
- Test representative Studio routes (`/api/links`, `/api/products`, `/api/analytics`), Settings routes (`/api/settings/profile`, `/api/settings/payouts`), and Admin routes (`/api/admin/payouts`, `/api/admin/bookings`) under `NEXT_LOCALE=en` and `NEXT_LOCALE=fr` verifying English/French `error`/`message` strings with zero Arabic leakage.
- Assert repository-wide invariant using `node:fs`: ZERO files under `src/app/api/` contain raw Arabic text inside `NextResponse.json(...)` calls.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/audit-v7-studio-and-admin-api-i18n.test.ts`
Expected: FAIL (`81` -> `65` API files still have raw Arabic `NextResponse.json(...)`).

- [ ] **Step 3: Implement domain API copy tables and replace hardcoded Arabic in all remaining `src/app/api/` routes**

1. Create `studio-api-i18n.ts`, `settings-api-i18n.ts`, and `admin-api-i18n.ts` (`<= 220` lines each; reuse shared keys like `unauthorized`/`forbidden`/`invalidRequest` from `commerce-api-i18n.ts` or `public-api-i18n.ts` rather than duplicating).
2. Migrate each route in the Studio, Settings/Auth/Webhooks, and Admin groups cleanly to `const locale = resolveApiLocale(request); const t = get...ApiCopy(locale);`, keeping every existing JSON shape, status code, and line count `<= 250` intact.
3. Also update any legacy unit tests in `tests/unit/` if they asserted an exact hardcoded Arabic API message while not sending an Arabic cookie/header (ensure tests pass or explicitly verify locale behavior!).

- [ ] **Step 4: Run targeted tests, API Arabic scan, and full type/lint checks**

Run:
`npx vitest run tests/unit/audit-v7-studio-and-admin-api-i18n.test.ts && ! grep -rnE 'NextResponse\.json.*[ء-ي]' src/app/api/ && npx tsc --noEmit && npm run lint -- --max-warnings 0`
Expected: PASS, zero matches from `grep`, `tsc` = `0`, `eslint` = `0` warnings.

- [ ] **Step 5: Commit**

```bash
git add src/shared/i18n/utils/ src/app/api/ tests/unit/
git commit -m "fix(i18n): localize remaining studio, settings, auth, webhook, and admin API responses"
```

---

### Task 4: Image Allowlist (`P2-1`), Hardened Edge CSP (`P2-1`), Dynamic Web Manifest (`P2-3`) & Final Full Gate

**Files:**
- Create: `src/features/auth/server/edge-csp.helper.ts`
- Modify: `next.config.ts:15-28`
- Modify: `src/features/auth/server/edge-middleware.helper.ts:208-238`
- Modify: `src/app/manifest.ts:1-35`
- Test: `tests/unit/audit-v7-security-csp-and-manifest.test.ts`

**Interfaces:**
- Produces (`src/features/auth/server/edge-csp.helper.ts`):
  - `buildContentSecurityPolicy(env?: NodeJS.ProcessEnv): string`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/audit-v7-security-csp-and-manifest.test.ts`:
- Assert `buildContentSecurityPolicy({ NODE_ENV: "production" })` does NOT include `'unsafe-eval'`, includes `object-src 'none'`, `base-uri 'self'`, and `form-action 'self'`.
- Assert `buildContentSecurityPolicy({ NODE_ENV: "development" })` retains `'unsafe-eval'` for dev HMR compatibility.
- Assert `next.config.ts` `images.remotePatterns` does NOT contain `hostname: "**"`, includes explicit trusted hosts (`lh3.googleusercontent.com`, `avatars.githubusercontent.com`, `*.public.blob.vercel-storage.com`), and includes dynamic hostname parsed from `S3_PUBLIC_URL` / `R2_PUBLIC_URL` when provided.
- Mock `cookies()` with `NEXT_LOCALE=en` and `NEXT_LOCALE=fr` and assert `await manifest()` returns `lang: "en", dir: "ltr"` and `lang: "fr", dir: "ltr"` with localized `name`/`description`, defaulting to `"ar"` / `"rtl"`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/audit-v7-security-csp-and-manifest.test.ts`
Expected: FAIL (`edge-csp.helper` missing, `hostname: "**"` present, `manifest()` static `"ar"`/`"rtl"`).

- [ ] **Step 3: Implement hardened `next.config.ts`, `edge-csp.helper.ts`, and async localized `src/app/manifest.ts`**

1. Update `next.config.ts` (`<= 80` lines):
   - Export helper or construct `remotePatterns` from explicit safe HTTPS domains (`lh3.googleusercontent.com`, `avatars.githubusercontent.com`, `cdn.discordapp.com`, `*.public.blob.vercel-storage.com`, plus hostnames dynamically extracted via `new URL(...)` from `S3_PUBLIC_URL`, `R2_PUBLIC_URL`, `NEXT_PUBLIC_STORAGE_URL`, `NEXT_PUBLIC_APP_URL`, `NEXTAUTH_URL`). Drop `hostname: "**"`.
2. Create `src/features/auth/server/edge-csp.helper.ts` (`<= 45` lines) and call it inside `applyEdgeSecurityHeaders` in `src/features/auth/server/edge-middleware.helper.ts` (`<= 240` lines):
   - Omit `'unsafe-eval'` outside `NODE_ENV === "development"`.
   - Include `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, preserving required payment/analytics/embed origins.
3. Update `src/app/manifest.ts` (`<= 60` lines):
   - Convert to `export default async function manifest(): Promise<MetadataRoute.Manifest>` reading `resolveServerLocale()` and returning localized `name`, `short_name`, `description`, `dir` (`getDirection(locale)`), and `lang` (`locale`).

- [ ] **Step 4: Run FULL Verification Gate (Line Cap, Prisma, TSC, ESLint, Full Vitest Suite, Production Build)**

Run inside `/home/ammar/المشاريع/AN LINKS/.worktrees/audit-v5-hardening`:
```bash
LC_ALL=C find src -type f \( -name '*.ts' -o -name '*.tsx' \) -exec wc -l {} + | awk '$2 != "total" && $1 > 250 {print; bad=1} END {exit bad}' && npx prisma validate && npx tsc --noEmit && npm run lint -- --max-warnings 0 && ! grep -rnE 'NextResponse\.json.*[ء-ي]' src/app/api/ && npm run test:unit && NODE_OPTIONS="--no-network-family-autoselection --dns-result-order=ipv4first --max-old-space-size=4096" npm run build
```
Expected: All checks exit `0`, zero `src/` files `> 250` lines, zero raw Arabic JSON errors in `src/app/api/`, 100% of unit tests passing, clean `next build`.

- [ ] **Step 5: Commit & Push Updated Branch**

```bash
git add next.config.ts src/features/auth/server/edge-csp.helper.ts src/features/auth/server/edge-middleware.helper.ts src/app/manifest.ts tests/unit/audit-v7-security-csp-and-manifest.test.ts
git commit -m "fix(security,pwa): restrict image domains, tighten production CSP, and localize web manifest"
git push
```
