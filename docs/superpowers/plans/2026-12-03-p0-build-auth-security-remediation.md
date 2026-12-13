# P0 Build, Auth (`/login`), Session & Security Remediation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restore passing TypeScript/Next.js production builds, harden `/login` & `/register` authentication flows (email verification, OAuth linking, password reset honesty, 2FA/session cleanup, `rememberMe`), and enforce uniform CSRF & secure cookie guarantees.

**Architecture:** Incremental fixes inside `src/middleware.ts`, `src/features/auth/`, `src/app/(auth)/`, `src/app/api/auth/`, and `src/shared/lib/request-security.ts`, keeping every modified or created file strictly $\le 250$ lines by extracting cohesive helpers where existing files exceed 250 lines.

**Tech Stack:** Next.js 15 App Router, NextAuth v4, TypeScript 5.7 (strict), Prisma ORM, PostgreSQL, Vitest, Upstash Redis REST (optional with fail-safe behavior).

**Spec:** [`system_audit_report.md`](file:///home/ammar/.gemini/antigravity/brain/cb88b226-9a51-4538-a1bd-ae0b983c2ab3/system_audit_report.md)

---

## Global Constraints

- Every `.ts` and `.tsx` file created or refactored must stay $\le 250$ lines.
- Preserve existing RTL Arabic UX copy and `dir="rtl"` compatibility while keeping error responses structured (`{ success: false, error }` or `{ success: false, errors }`).
- Never silently return success when a security check or transactional email dispatch fails in production.
- `npx tsc --noEmit` and `npm run build` must exit `0` after Task 1 and remain green after every task.

## Review Focus

1. **Middleware JWT narrowing regression:** `getToken` in `next-auth/jwt` returns `JWT | null` when `raw` is omitted; any wrapper typing it as `string | JWT | null` breaks `next build`.
2. **Pre-hijack prevention on OAuth linking:** Unverified credential accounts must NEVER auto-link to an OAuth provider, while verified accounts (including newly verified via email token) must link cleanly without hitting generic `AccessDenied`.
3. **Facebook OAuth missing `email_verified`:** Facebook Graph API omits `email_verified`; login/linking must neither allow unverified takeover nor silently lock out verified Facebook accounts.
4. **Session cookie lifetime on shared devices:** Unchecking `rememberMe` on `/login` must not leave a 30-day persistent cookie on disk.
5. **Cross-origin mutating requests:** Every mutating API route under `/api/admin/*`, `/api/links/*`, `/api/profile`, `/api/upload`, and `/api/subscriptions/checkout` must enforce `enforceSameOrigin`.

---

### Task 1: Fix `src/middleware.ts` TypeScript Regression & Restore Production Build

**Files:**
- Modify: `src/middleware.ts:1-15,202-269`
- Create (if splitting to keep $\le 250$ lines): `src/features/auth/server/edge-middleware.helper.ts`
- Test: `tests/unit/phase36-login-auth.test.ts`

**Interfaces:**
- Consumes: `getToken`, `type JWT` from `"next-auth/jwt"`.
- Produces: Type-safe `getEdgeAuthStateOnce()` returning `{ hasValidIdentity: boolean; resolvedUserId: string; resolvedSessionToken: string; rememberExpired: boolean; edgeOverlay: EdgeOverlayResult; pending2fa: boolean; effectiveRevoked: boolean; effectiveRole: unknown }`.

- [ ] **Step 1: Verify current TypeScript & build failure**
  Run: `npx tsc --noEmit`
  Expected: FAIL with 13 `TS2339` errors in `src/middleware.ts` (`Property 'id' does not exist on type 'string | JWT'`).

- [ ] **Step 2: Restore explicit `JWT | null` typing and split edge helpers from `src/middleware.ts`**
  - Import `type JWT` from `"next-auth/jwt"` in `src/middleware.ts` and type `cachedToken: JWT | null = null` and `getTokenOnce = async (): Promise<JWT | null> => ...` with `{ req: request, secret: resolveAuthSecret() || undefined, secureCookie, raw: false }` cast to `JWT | null`.
  - Extract `verifyEdge2faProof`, `getEdgeMaintenanceState`, and `getEdgeSessionAuthOverlay` into `src/features/auth/server/edge-middleware.helper.ts` so `src/middleware.ts` drops from 464 lines to $\le 240$ lines.

- [ ] **Step 3: Run typecheck, build, and auth tests**
  Run: `npx tsc --noEmit && npm run build && npx vitest run tests/unit/phase35-login-auth.test.ts tests/unit/phase36-login-auth.test.ts`
  Expected: PASS (exit 0 on `tsc`, `next build`, and Vitest).

- [ ] **Step 4: Commit**
  ```bash
  git add src/middleware.ts src/features/auth/server/edge-middleware.helper.ts
  git commit -m "fix(middleware): restore JWT typing for next build and extract edge auth helpers"
  ```

---

### Task 2: Fix `sessionToken` Propagation in `authOptions` & Unify `session-guard.ts` DB Lookups

**Files:**
- Modify: `src/features/auth/server/auth.options.ts:419-454` (and split OAuth/Credentials helpers if file > 250 lines)
- Modify: `src/features/auth/server/session-guard.ts:31-95`
- Modify: `tests/unit/post-audit-remediation.test.ts:105-149`
- Test: `tests/unit/session-guard-and-auth.test.tsx`, `tests/unit/post-audit-remediation.test.ts`

**Interfaces:**
- Produces: `session.user.sessionToken` populated in NextAuth `session` callback (`auth.options.ts`), and single-pass session verification in `getServerAuthStatus()`.

- [ ] **Step 1: Write failing test for `session()` callback propagating `sessionToken` & `getServerAuthStatus` avoiding duplicate `userSession` query**
  - Assert in `tests/unit/session-guard-and-auth.test.tsx` that `authOptions.callbacks.session` copies `token.sessionToken` onto `session.user.sessionToken` and returns `{ expires: session.expires }` (no `user`) when `requires2fa` proof fails.
  - Update `tests/unit/post-audit-remediation.test.ts:106-109` to provide `sessionToken` / mock `getServerAuthStatus` properly or align mock with `requireAdminSession`.

- [ ] **Step 2: Run targeted tests to verify failure**
  Run: `npx vitest run tests/unit/session-guard-and-auth.test.tsx tests/unit/post-audit-remediation.test.ts`
  Expected: FAIL (`sessionToken` missing on `session.user` / `401` on `adminPayoutPatch`).

- [ ] **Step 3: Implement `sessionToken` propagation & touch-only optimization**
  - In `auth.options.ts` `session()` callback, copy `(session.user as AuthUser).sessionToken = typeof token.sessionToken === "string" ? token.sessionToken : undefined`.
  - In `src/app/layout.tsx`, avoid calling `getServerSession(authOptions)` unconditionally on static/public pages without auth cookies (`cookies().has("next-auth.session-token") || cookies().has("__Secure-next-auth.session-token")`), or delegate client session hydration to `SessionProvider` when no session cookie exists so `/login` and `/[username]` avoid needless DB roundtrips.

- [ ] **Step 4: Run tests to verify pass**
  Run: `npx vitest run tests/unit/session-guard-and-auth.test.tsx tests/unit/post-audit-remediation.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/features/auth/server/auth.options.ts src/features/auth/server/session-guard.ts src/app/layout.tsx tests/unit/session-guard-and-auth.test.tsx tests/unit/post-audit-remediation.test.ts
  git commit -m "fix(auth): propagate sessionToken on session.user and skip session DB query without auth cookie"
  ```

---

### Task 3: Implement Email Verification Flow (`PRD AUTH-1`) & Unblock OAuth Linking

**Files:**
- Modify: `prisma/schema.prisma` (add `EmailVerificationToken` model or reuse signed token / dedicated model)
- Create: `src/features/auth/services/email-verification.service.ts`
- Create: `src/app/api/auth/verify-email/route.ts`
- Create: `src/app/api/auth/resend-verification/route.ts`
- Create: `src/app/(auth)/verify-email/page.tsx`
- Modify: `src/lib/mailer.ts` (add `sendVerificationEmail(email, token)`)
- Modify: `src/app/api/auth/register/route.ts:88-128`
- Modify: `src/features/auth/components/RegisterForm.tsx:85-100`
- Test: `tests/unit/email-verification.test.ts`

**Interfaces:**
- Produces:
  - `createAndSendVerificationToken(email: string): Promise<{ sent: boolean; error?: string }>`
  - `verifyEmailToken(rawToken: string): Promise<{ ok: boolean; error?: string }>`
  - `GET/POST /api/auth/verify-email` and `POST /api/auth/resend-verification`

- [ ] **Step 1: Write failing tests in `tests/unit/email-verification.test.ts`**
  - Test token hashing (SHA-256 stored in DB, raw token sent in link), 24-hour expiry rejection, single-use consumption setting `User.emailVerified = new Date()`, and `register/route.ts` triggering `createAndSendVerificationToken`.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/unit/email-verification.test.ts`
  Expected: FAIL (module not found).

- [ ] **Step 3: Implement schema, service, mailer template, API routes, and `/verify-email` UI**
  - Add `EmailVerificationToken` (`id`, `email`, `token` unique, `expiresAt`, `createdAt`) to `prisma/schema.prisma` and run `npx prisma generate`.
  - Implement `email-verification.service.ts` ($\le 120$ lines) and `sendVerificationEmail` in `src/lib/mailer.ts`.
  - In `register/route.ts`, call `createAndSendVerificationToken(newUser.email)` and return `requiresEmailVerification: true` (or show a non-blocking verification banner in `/dashboard` while keeping `emailVerified` enforced before OAuth auto-linking and sensitive payouts/actions).

- [ ] **Step 4: Run tests and validate Prisma**
  Run: `npx prisma validate && npx vitest run tests/unit/email-verification.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add prisma/schema.prisma src/lib/mailer.ts src/features/auth/services/email-verification.service.ts src/app/api/auth/verify-email/route.ts src/app/api/auth/resend-verification/route.ts src/app/\(auth\)/verify-email/page.tsx src/app/api/auth/register/route.ts tests/unit/email-verification.test.ts
  git commit -m "feat(auth): implement email verification tokens, API, and /verify-email page"
  ```

---

### Task 4: Fix Forgot-Password Email Delivery Honesty, Timing Side-Channel & SMTP/Resend Alignment

**Files:**
- Modify: `src/lib/mailer.ts:1-75`
- Modify: `src/features/auth/services/password-reset.service.ts:21-55`
- Modify: `src/app/api/auth/forgot-password/route.ts:37-56`
- Modify: `.env.example:13-19`
- Test: `tests/unit/password-reset.test.ts`

- [ ] **Step 1: Write failing test in `tests/unit/password-reset.test.ts`**
  - Verify `createPasswordResetToken` returns `{ ok: false, error: "EMAIL_DELIVERY_FAILED" }` when `sendPasswordResetEmail` returns `{ sent: false }` in production (and rolls back the unused token).
  - Verify `POST /api/auth/forgot-password` returns `503` when email transport fails to send, and `200` with constant minimum response jitter/timing when user does not exist vs exists.
  - Verify `createPasswordResetToken` refuses or handles OAuth-only accounts (`passwordHash === null`) cleanly without allowing unverified account takeover.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/password-reset.test.ts`
  Expected: FAIL on production mail-failure assertion.

- [ ] **Step 3: Update `mailer.ts`, `password-reset.service.ts`, `forgot-password/route.ts`, and `.env.example`**
  - Remove misleading `SMTP_*` vars from `.env.example` (or implement SMTP transport explicitly if desired — prefer Resend-only cleanup in `.env.example` to keep YAGNI & zero unused dependencies, unless SMTP is requested).
  - On `!mailResult.sent`, delete the created token and return `{ ok: false, error: "تعذر إرسال رسالة الاستعادة حالياً" }` (`503`).
  - Normalize execution floor (e.g. minimum 150ms delay on missing/suspended accounts in non-test environments) to mitigate email-enumeration timing side-channels.

- [ ] **Step 4: Run test to verify pass**
  Run: `npx vitest run tests/unit/password-reset.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/lib/mailer.ts src/features/auth/services/password-reset.service.ts src/app/api/auth/forgot-password/route.ts .env.example tests/unit/password-reset.test.ts
  git commit -m "fix(auth): fail closed on password reset email delivery errors and align mailer env docs"
  ```

---

### Task 5: Fix Facebook/Apple OAuth Edge Cases & OAuth Error Routing

**Files:**
- Modify: `src/features/auth/server/auth.options.ts:222-270,64-98`
- Modify: `src/features/auth/server/dynamic-auth.ts:71-110`
- Modify: `src/features/admin/services/oauth-settings.service.ts:123-129,215-225`
- Modify: `src/features/auth/components/GoogleAuthButton.tsx:110-167`
- Test: `tests/unit/phase33-login-auth.test.ts`, `tests/unit/phase36-login-auth.test.ts`

- [ ] **Step 1: Write failing tests**
  - Verify `signIn` redirects with `/login?error=OAuthAccountNotLinked` (instead of generic `AccessDenied`) when `provisionOAuthUser` returns `null` due to unverified linking guard.
  - Verify Apple OAuth cookie override (`sameSite: "none"`) works even when `isHttpsOrigin` was initially false and `oauth-settings.service.ts` validates `"BEGIN PRIVATE KEY"` consistently with `buildAppleClientSecret`.
  - Verify `getPublicOAuthStatuses()` uses `lastGoodRuntimeCache.visibility` on transient DB errors and omits Apple when `buildAppleClientSecret` returns `null`.

- [ ] **Step 2: Run tests to verify failure**
  Run: `npx vitest run tests/unit/phase33-login-auth.test.ts tests/unit/phase36-login-auth.test.ts`

- [ ] **Step 3: Implement fixes**
  - Return `"/login?error=OAuthAccountNotLinked"` from `signIn` callback when `existing && !alreadyBound` is rejected.
  - For Facebook OAuth, either document/block auto-linking to password accounts (showing `OAuthAccountNotLinked`) or require verified email confirmation before linking, and never leave `emailVerified` ambiguous.
  - Hide disabled OAuth buttons by default on `/login` & `/register` when none are enabled (`showWhenDisabled` default `false` or collapsed info), eliminating misleading disabled buttons.

- [ ] **Step 4: Run tests to verify pass**
  Run: `npx vitest run tests/unit/phase33-login-auth.test.ts tests/unit/phase36-login-auth.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/features/auth/server/auth.options.ts src/features/auth/server/dynamic-auth.ts src/features/admin/services/oauth-settings.service.ts src/features/auth/components/GoogleAuthButton.tsx tests/unit/phase33-login-auth.test.ts tests/unit/phase36-login-auth.test.ts
  git commit -m "fix(oauth): route unlinked OAuth rejections cleanly, harden Apple PKCE cookies, and tidy disabled OAuth UI"
  ```

---

### Task 6: Fix `rememberMe` Cookie Persistence, `signOut` 2FA Cookie Cleanup & `LoginForm` UX

**Files:**
- Modify: `src/features/auth/components/LoginForm.tsx:35,120-131,191-197`
- Modify: `src/features/auth/server/auth.options.ts:66-74,456-475`
- Modify: `src/features/auth/components/UserNavMenu.tsx:180-190`
- Modify: `src/features/settings/components/security/SecurityTwoFactorCard.tsx:80-95`
- Modify: `src/app/api/settings/security/2fa/route.ts:70-85`
- Test: `tests/unit/phase34-login-auth.test.ts`, `tests/unit/phase36-login-auth.test.ts`

- [ ] **Step 1: Write failing tests**
  - Test that signing out via `UserNavMenu` calls `/api/auth/clear-session` (clearing both NextAuth cookies and `anlinks_oauth_2fa`), and that `LoginForm` calls `await updateSession()` after credentials login before redirecting.
  - Test that `SecurityTwoFactorCard` passes a clear TOTP/backup input (not masked password error) when `hasPassword === false` (OAuth-only user).
  - Test `LoginForm` renders `2FA_REQUIRED` prompt in a neutral info/primary callout rather than red `role="alert"` error box, and resets `needsTwoFactor` appropriately.

- [ ] **Step 2: Implement fixes**
  - Default `rememberMe` cleanly; when `rememberMe === false`, enforce short session token TTL + `clear-session` / session-scoped cookie handling via custom `cookies` or post-login endpoint so shared-device logouts do not persist 30-day cookies.
  - Update `UserNavMenu` logout handler to hit `DELETE /api/auth/verify-oauth-2fa` or `/api/auth/clear-session` alongside `signOut()`.
  - Update `LoginForm.tsx` to call `await updateSession?.().catch(() => {})` after successful `loginWithCredentials`, separate `twoFactorNotice` state from `error`, and fix `?verify2fa=1` unauthenticated flash.

- [ ] **Step 3: Run tests to verify pass**
  Run: `npx vitest run tests/unit/phase34-login-auth.test.ts tests/unit/phase36-login-auth.test.ts`
  Expected: PASS.

- [ ] **Step 4: Commit**
  ```bash
  git add src/features/auth/components/LoginForm.tsx src/features/auth/components/UserNavMenu.tsx src/features/settings/components/security/SecurityTwoFactorCard.tsx src/app/api/settings/security/2fa/route.ts tests/unit/phase34-login-auth.test.ts tests/unit/phase36-login-auth.test.ts
  git commit -m "fix(auth-ux): clear 2FA proof on signout, sync useSession after login, and fix OAuth 2FA disable UX"
  ```

---

### Task 7: Enforce Uniform `enforceSameOrigin` CSRF Guard & Secure Cookie Detection

**Files:**
- Modify: `src/features/auth/server/auth-constants.ts:19-25`
- Modify: `src/app/api/admin/auth-providers/route.ts`
- Modify: `src/app/api/admin/settings/route.ts`
- Modify: `src/app/api/admin/users/[id]/role/route.ts`
- Modify: `src/app/api/admin/users/[id]/suspend/route.ts`
- Modify: `src/app/api/admin/users/[id]/delete/route.ts`
- Modify: `src/app/api/admin/sessions/[id]/route.ts`
- Modify: `src/app/api/links/route.ts`, `src/app/api/links/[id]/route.ts`, `src/app/api/profile/route.ts`, `src/app/api/upload/route.ts`, `src/app/api/subscriptions/checkout/route.ts`
- Test: `tests/unit/p0-security-remediation.test.ts`

- [ ] **Step 1: Write failing CSRF tests in `tests/unit/p0-security-remediation.test.ts`**
  - Send cross-origin `Origin: https://evil.example` `POST`/`PATCH`/`DELETE` requests to `/api/admin/settings`, `/api/links`, `/api/profile`, `/api/upload`, and `/api/subscriptions/checkout`, asserting `403`.
  - Test `isSecureCookieEnvironment()` returns `true` when `NODE_ENV === "production"` unless `ALLOW_INSECURE_LOCAL_HTTP=true`.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/unit/p0-security-remediation.test.ts`
  Expected: FAIL (`403` not returned on cross-origin mutating requests).

- [ ] **Step 3: Apply `enforceSameOrigin(request)` across all listed mutating handlers and update `isSecureCookieEnvironment()`**

- [ ] **Step 4: Run full auth & security test suites + `tsc --noEmit` + `npm run build`**
  Run: `npx tsc --noEmit && npm run build && npx vitest run tests/unit/p0-security-remediation.test.ts tests/unit/phase35-login-auth.test.ts tests/unit/phase36-login-auth.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/features/auth/server/auth-constants.ts src/app/api/ tests/unit/p0-security-remediation.test.ts
  git commit -m "security(csrf): enforce same-origin checks across admin and creator mutating APIs"
  ```
