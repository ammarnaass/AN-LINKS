# Full-Element Appearance & Identity Studio Parity (`/dashboard/appearance`)

* **Author:** Ammar
* **Date:** 2026-12-23

## Overview

Creators opening `/dashboard/appearance` see controls that appear disconnected from both the live phone preview and the public `/[username]` page. Several existing `AppearanceConfig` properties (`textPrimaryColor`, `textSecondaryColor`, `displayNameSize`, `bioSize`, `bioLineHeight`, `headerAlign`, `avatarShadow`, `buttonHeight`, `buttonTextAlign`, `showShareQr`, `showLinksCount`, `showFooterReport`) are ignored by the phone simulator and in many cases by the live bio components too. Inline identity editing (`displayName`, `bio`, `location`, `avatarUrl`) is read-only and redirects users away to `/dashboard/settings?tab=profile`, while Social Icons Bar styling, Store/Booking/Newsletter visual compactness, Footer Branding, AI Copilot visibility, and Wide Desktop (`BENTO_2D`) previews lack controls or preview fidelity.

This brief defines the requirements, technical pitfalls, and open decisions to bring **every visual element** of the public bio page under direct Studio control with 100% live-preview parity.

## Analysis

### 1. Grounded Audit of Current Gaps (Codebase Verification)
1. **Autosave Endpoint & Silent Identity Drop**:
   * `useAppearanceAutosave.ts` calls `patchAppearanceProfile` -> `PATCH /api/profile` (`updateCreatorProfileWithValidation`), which **already validates and saves** `displayName`, `bio`, `location`, and `avatarUrl` (`parseProfileUpdates` + `sanitizeThumbnailUrl`). Sending these to `PUT /api/settings/profile` is unnecessary and risky (that route requires `email` + `username`, triggers password checks on email changes, and enforces a strict 10/min rate limit).
   * However, `getAppearancePatchPayload()` (`useAppearanceAutosave.ts`) omits `displayName`, `bio`, `location`, and `avatarUrl`, `customizerProfile` omits `location`, and `handleProfileChange` uses `p.avatarUrl || undefined`, which prevents removing an avatar (`null`).
2. **Parity Is Broken on Both the Simulator AND the Public Bio Page**:
   * **Phone Simulator (`PhoneScreenContent`, `PhoneProfileHeader`, `PhoneLinksSection`)**: Ignores `textPrimaryColor`, `textSecondaryColor`, `displayNameSize`, `bioSize`, `bioLineHeight`, `headerAlign`, `avatarShadow`, `buttonHeightClass`, `buttonAlignClass`, `showShareQr`, `showLinksCount`, `showStore`, `showNewsletter`, and `showFooterReport` (hardcodes an Arabic footer string).
   * **Public Bio Page (`BioMainFrame`, `ProfileAvatar`, `ProfileDetails`, `ProfileActionBar`, `ProfileStatsBar`, `BioLinksDeck`, `BioFooter`)**: Ignores `avatarSize`, `avatarShadow`, `avatarGlow` in `ProfileAvatar`; ignores `displayNameSize`, `bioSize`, `bioLineHeight`, `headerAlign`, `textPrimaryColor`, `textSecondaryColor` in `ProfileDetails`; omits `buttonHeightClass`, `buttonAlignClass`, and `buttonStyleOverride` in `BioLinksDeck`; keeps QR and Report buttons visible with no-op `() => {}` handlers when `showShareQr` or `showFooterReport` is `false`; and hides `linksCount` as `0` instead of hiding the stat badge.
3. **Preview Data & Breakpoint Drift**:
   * `fetchPreviewBundle()` (`src/shared/lib/preview.client.ts`) only fetches `/api/profile` and `/api/links`. It does not fetch Store products, Booking `servicesCount`, Newsletter settings/copy, or plan entitlements (`allowRemoveBranding`, `allowAiCopilot`). `toPhoneMockupProps()` never passes `servicesCount`, so `PhoneBookingsBadge` never renders.
   * `PhoneWebviewIframe` loads `/${username}?preview=true` from PostgreSQL, so toggling to WebView before the 600ms debounce finishes displays stale saved state. Meanwhile `BioPageContent.tsx` suppresses `BioAiAgentWidget` whenever `isPreview` is `true`.
   * `BioLinksDeck` relies on viewport-based Tailwind breakpoints (`sm:grid-cols-4`), so a non-iframe wide Bento div inside `/dashboard/appearance` triggers desktop rules based on browser width rather than the preview container width.
4. **Structural & Lint Guardrails (`<= 250` lines/file)**:
   * `appearance-config.schema.ts` (244 lines), `PhoneScreenContent.tsx` (200 lines), `BioMainFrame.tsx` (195 lines), and `appearance-styles.resolver.ts` (181 lines) are near the 250-line cap and must be decomposed before expansion.
   * `eslint.config.mjs` blocks `src/shared/**` from importing `@/features/*` and blocks UI components from importing `../services/*` directly (inline avatar/banner upload calls must sit in `src/features/appearance/hooks/`).

### 2. Inventive Contradictions & Proposed Mechanisms
* **Simulator Speed vs. WebView Fidelity -> Zero-Lag `postMessage` Bridge**: Render `PhoneScreenContent` (`0ms` instant Simulator) as default, and when `BioPageContent` mounts with `?preview=true`, listen for same-origin `window.postMessage` (`ANLINKS_PREVIEW_STATE`) to overlay unsaved `PreviewState` in memory. This lets both **Live WebView (375px)** and **Scaled Desktop (`1024px` iframe / `@container` layout)** update with zero DB lag.
* **Free Color Picking vs. Legibility -> Non-Blocking WCAG Telemetry + 1-Click Fix**: Compute composited contrast (`textPrimaryColor`, `textSecondaryColor`, `buttonTextColor` against composited backgrounds) in `src/shared/utils/appearance-contrast.utils.ts`. Warn non-destructively when contrast drops below `4.5:1` (`3.0:1` for large `displayNameSize >= 24px`) and offer a 1-click "Fix Contrast" action instead of blocking sliders.
* **Multi-Panel Navigation Friction -> Click-in-Preview Section Focus**: Clicking any element inside the Simulator (`Avatar`, `Bio`, `Socials`, `Links`, `Store`, `Newsletter`, `Footer`) expands and scrolls to the matching accordion section in `ThemeCustomizer`.

## Goals vs. Non-Goals

### In-Scope Goals
* Inline editing of `displayName`, `bio`, `location`, and `avatarUrl` (upload + remove to `null`) inside `ProfileEditorCard` via a dedicated upload hook (`useInlineAvatarUpload.ts`) saved through `PATCH /api/profile` autosave.
* Full 1:1 token wiring across `AppearanceStylesResolver`, `features/bio/*`, and `shared/ui/phone/*` for typography colors/sizes, `headerAlign`, `avatarSize`/`avatarShadow`/`avatarGlow`, `buttonHeight`/`buttonTextAlign`/color overrides, `showShareQr`, `showLinksCount`, and `showFooterReport`.
* New `AppearanceConfig` controls for:
  * **Social Icons Bar**: `socialIconShape` (`circle | rounded | square | pill`), `socialIconSize` (`sm | md | lg`), and `socialIconColorMode` (`theme | brand | accent | monochrome`).
  * **Module Compactness**: `storeStyle`, `bookingStyle`, `newsletterStyle` (`full | compact`).
  * **Footer Branding & AI Copilot**: `showFooterBranding` (gated by `allowRemoveBranding`), `showAiCopilot`, and `aiCopilotPosition` (`bottom-end | bottom-start`).
* Hydrate `PreviewContext` with lightweight preview metadata (`servicesCount`, store summary, newsletter flags, plan entitlements) and add a 3-mode `AppearancePreviewStage` (**Simulator** / **Live WebView** / **Desktop Bento**).
* Non-blocking WCAG contrast warning banner (`ContrastSafetyNotice`) and click-in-preview accordion focus, with full `ar`/`en`/`fr` translations and strict `<= 250` lines/file splits.

### Out-of-Scope Non-Goals
* Account security & routing settings (`username`, `email`, `phone`, password change, SEO indexing, tracking pixels) remain in `/dashboard/settings?tab=profile`.
* Rebuilding link CRUD, product CRUD, or consultation service CRUD inside the Appearance page (Studio controls visibility, order, and styling; preview cards show live data or sample preview placeholders when empty).
* Replacing the underlying authentication, checkout, or payment engines.

## Alternatives Weighed

1. **Routing Inline Identity Edits Through `PUT /api/settings/profile`** — Rejected: requires `email` + `username`, triggers step-up verification when `email` changes, has a strict 10/min rate limit incompatible with autosave, and `PATCH /api/profile` already supports `displayName`, `bio`, `location`, and `avatarUrl`.
2. **Replacing Simulator Completely with an `iframe` Only** — Rejected: introduces cold reload latency on page switches and fails offline/isolated unit DOM inspection without Playwright; combining fast Simulator + `postMessage`-synced WebView/Desktop gives zero-lag editing alongside pixel-exact verification.
3. **Hard-Blocking Low-Contrast Color Picks** — Rejected: causes frustrating slider lockouts during multi-step color customization; non-blocking warning + 1-click auto-fix preserves creative control while protecting accessibility.

## Key Decisions & Staging for Next Steps

* **Open Decision 1 (Autosave Entitlement Check)**: Audit `isAdvancedProfilePatch` in `profile-api.service.ts` so basic identity fields (`displayName`, `bio`, `location`, `avatarUrl`) always save on free plans without `403`.
* **Open Decision 2 (Unconfigured Modules Preview)**: Decide whether enabling `showStore`, `showBooking`, or `showNewsletter` in `/dashboard/appearance` with 0 items shows a clearly marked sample preview card (with a setup shortcut) or stays hidden until configured.
* **Open Decision 3 (WebView `postMessage` vs. Autosave Flush)**: Confirm whether `/?preview=true` should accept same-origin `postMessage` live overlays for instant WebView + Desktop Bento updates.
* **Open Decision 4 (Entitlement UI Semantics)**: Confirm whether `showFooterBranding` and `showAiCopilot` should appear as locked/upgrade-badged toggles or be hidden when the user's plan disables `allowRemoveBranding` / `allowAiCopilot`.
* **Phased Staging Target for `/egm-draft`**:
  * **Phase 1**: Modularize `appearance-config.*` & `appearance-styles.resolver.ts`, add new schema keys + WCAG contrast utility + `PreviewContext` hydration.
  * **Phase 2**: Wire full visual parity across `features/bio/*` and `shared/ui/phone/*` (including `ar/en/fr` strings).
  * **Phase 3**: Implement inline identity/upload controls, new Studio accordions (`SocialBarControls`, `ModulesCompactnessControls`, `BrandingCopilotControls`, `ContrastSafetyNotice`), and the 3-mode `AppearancePreviewStage`.
