# Full-Element Appearance & Identity Studio Parity (`/dashboard/appearance`)

*   **Author:** Ammar
*   **Status:** Proposed
*   **Date:** 2026-12-23

--------------------------------------------------------------------------------

## Overview

This document specifies the design to bring every visual element of the public creator profile page (`/[username]`) under direct control in the Appearance & Identity Studio (`/dashboard/appearance`), with exact 1:1 visual parity in the live preview. It resolves three connected breakdowns: silent drops of inline identity updates (`displayName`, `bio`, `location`, `avatarUrl`), ignored `AppearanceConfig` tokens in both the phone simulator and live bio components, and missing Studio controls and preview hydration for Store, Booking, Newsletter, Social Icons Bar, Footer Branding, AI Copilot, and Desktop (`BENTO_2D`) layouts.

## The Problem

Creators using `/dashboard/appearance` encounter mismatches between what they configure in the Studio, what renders in the live phone preview, and what visitors see on `/[username]`:

1. **Identity Is Read-Only in the Studio**: `ProfileEditorCard` forces users out to `/dashboard/settings?tab=profile` to change their display name, bio, location, or avatar. Meanwhile, `useAppearanceAutosave` sends patches to `PATCH /api/profile` without `displayName`, `bio`, `location`, or `avatarUrl`, and coerces `avatarUrl` with `|| undefined`, blocking avatar removal (`null`).
2. **Existing `AppearanceConfig` Fields Are Dropped in Both Renderers**:
   * **Phone Simulator (`PhoneScreenContent`, `PhoneProfileHeader`, `PhoneLinksSection`)**: Ignores `textPrimaryColor`, `textSecondaryColor`, `displayNameSize`, `bioSize`, `bioLineHeight`, `headerAlign`, `avatarShadow`, `buttonHeightClass`, `buttonAlignClass`, `showShareQr`, `showLinksCount`, `showStore`, `showNewsletter`, and `showFooterReport` (rendering a static Arabic footer label regardless of locale).
   * **Public Bio Components (`BioMainFrame`, `ProfileAvatar`, `ProfileDetails`, `ProfileActionBar`, `ProfileStatsBar`, `BioLinksDeck`, `BioFooter`)**: Ignore `avatarSize`, `avatarShadow`, `avatarGlow`, `displayNameSize`, `bioSize`, `bioLineHeight`, `headerAlign`, `textPrimaryColor`, `textSecondaryColor`, `buttonHeightClass`, `buttonAlignClass`, and `buttonStyleOverride`. When `showShareQr` or `showFooterReport` is `false`, `BioMainFrame` keeps the QR and Report buttons visible with no-op click handlers instead of hiding them.
3. **Missing Page Controls & Preview Data Blind Spots**:
   * The public page renders a Social Icons Bar, Digital Store card, Booking card, Newsletter card, Footer Branding, and an AI Copilot floating widget (`BioAiAgentWidget`), yet the Studio lacks visual controls for social icon styling (`shape`, `size`, `colorMode`), module compactness (`full` vs. `compact`), footer branding toggle (when entitled), and AI Copilot visibility/placement.
   * `fetchPreviewBundle` does not load Store products, Booking `servicesCount`, Newsletter state/copy, or plan entitlements (`allowRemoveBranding`, `allowAiCopilot`), so Simulator cards are missing or empty. Furthermore, `AppearanceWorkspace` locks the preview at `340px` simulator width, hiding `BENTO_2D` multi-column behavior and `WebView` parity.

## Goals

*   **Inline Identity Control**: Allow editing `displayName`, `bio`, `location`, and uploading/removing `avatarUrl` directly inside `ProfileEditorCard`, persisting via the existing `PATCH /api/profile` autosave loop with zero entitlement regressions on free plans.
*   **Full 1:1 Token Parity**: Wire every `AppearanceConfig` visual property identically through shared tokens (`computeAppearanceStyles`) into **both** `shared/ui/phone/*` and `features/bio/*`, with complete `ar`/`en`/`fr` translations.
*   **Complete Visual Surface Coverage**: Add validated Studio controls for Social Icons Bar styling, Store/Booking/Newsletter visual compactness, Footer Branding (gated by `allowRemoveBranding`), AI Copilot visibility/placement, WCAG AA contrast warnings + 1-click auto-fix, and click-in-preview accordion focus.
*   **Multi-Viewport Live Preview**: Hydrate `PreviewContext` with lightweight Store/Booking/Newsletter/entitlement metadata and support **Simulator** (`0ms`), **Live WebView (`375px`)**, and **Desktop Bento (`1024px`)** preview modes.
*   **Modular Hygiene**: Maintain strict `<= 250` lines per `.ts`/`.tsx` file, zero `any`, and strict ESLint `no-restricted-imports` barrel boundaries.

## Non-Goals

*   Moving account/security/SEO management (`username`, `email`, `phone`, password change, tracking pixels, SEO indexing) out of `/dashboard/settings?tab=profile`.
*   Building full CRUD editors for Links, Digital Products, or Consultation Services inside `/dashboard/appearance` (those remain in their dedicated dashboard tabs; Appearance controls layout, order, visibility, and visual styling).
*   Modifying payment checkout flows, webhook processors, or database schema outside existing JSON `appearanceConfig` / profile columns (unless explicitly warranted in Technical Plan).

## Open Questions

All open design questions from brainstorming are resolved and encoded into the Technical Plan below:
*   Empty module previews (`showStore`, `showBooking`, `showNewsletter` with 0 real items) render labeled sample preview cards in the Simulator.
*   `Live WebView (375px)` and `Desktop Bento (1024px)` use a same-origin `window.postMessage` (`ANLINKS_PREVIEW_STATE`) live overlay inside `/?preview=true`.
*   Plan-gated controls (`allowRemoveBranding`, `allowAiCopilot`) render as entitlement-locked toggles with an upgrade badge linking to `/pricing`, enforced server-side.

## Critical User Journeys (CUJs)

### CUJ 1: Inline Identity Edit & Immediate Reflection
*   **Given**: A creator opens `/dashboard/appearance` on a desktop or mobile screen.
*   **When**: The creator edits `displayName`, `bio`, `location`, or uploads/clears their avatar inside `ProfileEditorCard`.
*   **Then**: The live preview updates immediately on keystroke/upload, the change persists through `PATCH /api/profile` autosave (without failing free-plan entitlement checks), and reloading `/[username]` shows the identical identity and avatar state.

### CUJ 2: End-to-End Parity for Typography, Container, Buttons, Socials & Toggles
*   **Given**: A creator customizes `textPrimaryColor`, `displayNameSize`, `bioLineHeight`, `headerAlign`, `avatarSize`/`avatarShadow`, `buttonHeight`, `buttonTextAlign`, `socialIconShape`/`socialIconColorMode`, and toggles `showShareQr`, `showLinksCount`, or `showFooterReport`.
*   **When**: The creator inspects the Phone Simulator, switches to Live WebView or Desktop Bento, and then visits `/[username]` as a visitor.
*   **Then**: All three surfaces (`Simulator`, `WebView/Desktop`, and public `/[username]`) render identical visual styling, alignment, and visible/hidden element states, and hidden QR/Report buttons are absent from the DOM rather than disabled no-ops.

### CUJ 3: Contrast Legibility Warning & Quick Remediation
*   **Given**: A creator sets `textPrimaryColor` or `buttonTextColor` close in luminance to the composited frame or button background.
*   **When**: Composited contrast drops below WCAG AA (`4.5:1` normal text, `3.0:1` large headings `>= 24px`).
*   **Then**: `ContrastSafetyNotice` highlights the affected slot without blocking edits and offers a 1-click auto-fix adjustment that restores accessible contrast while keeping the chosen theme colors intact.

### CUJ 4: Reordering & Styling Dynamic Page Modules (Links, Store, Booking, Newsletter, AI Copilot)
*   **Given**: A creator has links and optional monetization modules on their profile.
*   **When**: The creator reorders sections in `SectionsOrderControls`, picks compact vs. full card styles, toggles Footer Branding or AI Copilot placement, and switches preview viewports (`Simulator` / `WebView` / `Desktop Bento`).
*   **Then**: Section order, compactness, branding, and AI Copilot placement update live in the preview stage and persist on the public page.

## Technical Plan (Architecture)

The architecture establishes a single source of visual truth (`src/shared/utils/appearance-styles.resolver.ts` and `appearance-social-styles.ts`) consumed identically by the phone simulator (`src/shared/ui/phone/*`) and the public bio page (`src/features/bio/*`), while keeping Studio state edits, database persistence, and multi-viewport live previews decoupled across clean module boundaries (`<= 250` lines/file).

```mermaid
flowchart LR
  Studio["Appearance Studio UI<br/>(ProfileEditorCard + ThemeCustomizer)"] -->|updateProfile| PreviewCtx["PreviewContext State<br/>(Identity + Config + Metadata)"]
  Studio -->|File Upload| UploadHook["useInlineAvatarUpload Hook<br/>(POST /api/upload)"]
  PreviewCtx -->|600ms Diffed Patch| Autosave["useAppearanceAutosave<br/>(PATCH /api/profile)"]
  PreviewCtx -->|Tokens| Kernel["Shared Style Kernel<br/>(appearance-styles.resolver + social + contrast)"]
  Kernel -->|0ms| Simulator["PhoneScreenContent<br/>(Simulator + Sample Empty Modules)"]
  PreviewCtx -->|postMessage ANLINKS_PREVIEW_STATE| PreviewFrame["/?preview=true Iframe<br/>(WebView 375px / Desktop 1024px)"]
  Kernel --> BioPage["BioPageContent & BioMainFrame<br/>(Public + Live Preview Frame)"]
```

### 1. Data & Validation Layer (`src/shared/`)
*   **Modular Config Split**: Decompose `appearance-config.schema.ts` (currently 244 lines) into `appearance-config.defaults.ts` (enums + defaults), `appearance-config.validators.ts` (patch clamping, bounds, `sectionOrder` normalization), and `appearance-config.schema.ts` (resolver, merger, and public re-exports).
*   **New `AppearanceConfig` Fields**:
    *   `socialIconShape`: `"circle" | "rounded" | "square" | "pill"` (default `"circle"`).
    *   `socialIconSize`: `"sm" | "md" | "lg"` (default `"md"`).
    *   `socialIconColorMode`: `"theme" | "brand" | "accent" | "monochrome"` (default `"theme"`).
    *   `storeStyle`, `bookingStyle`, `newsletterStyle`: `"full" | "compact"` (default `"full"`).
    *   `showFooterBranding`: `boolean` (default `true`; effective visibility `showFooterBranding || !allowRemoveBranding`).
    *   `showAiCopilot`: `boolean` (default `true`; effective visibility `showAiCopilot && allowAiCopilot`).
    *   `aiCopilotPosition`: `"bottom-end" | "bottom-start"` (default `"bottom-end"`).
*   **Expanded Style Kernel & Contrast Checker**:
    *   Extend `computeAppearanceStyles` to emit `textPrimaryStyle`, `textSecondaryStyle`, `displayNameStyle`, `bioStyle`, `bioLineHeightClass`, `headerContainerAlignClass`, `headerTextAlignClass`, `avatarShadowClass`, `buttonHeightClass`, and `buttonAlignClass`.
    *   Create `appearance-social-styles.ts` to map social bar shape, size, and color mode uniformly (using platform brand colors or accent/monochrome tint).
    *   Create `appearance-contrast.utils.ts` implementing WCAG 2.1 relative-luminance contrast computation over composited frame backgrounds (`frameBgColor` + `frameBgOpacity`) and button backgrounds (`buttonBgColor` / `accentColor`), plus a light/dark lightness adjuster for 1-click accessible remediation.

### 2. Identity Persistence & Preview Data Hydration
*   **Preview Metadata API Hydration**: Extend `GET /api/profile` (inside `getCreatorProfileForSettings` or parallel read) with lightweight non-PII preview metadata (`previewMeta`: `productsCount`, up to 3 minimal `products` previews `{ id, title, price, currency }`, `servicesCount`, `newsletterEnabled`, `newsletterTitle`, `allowRemoveBranding`, `allowAiCopilot`). `fetchPreviewBundle` and `PreviewContext` populate `PreviewState` and forward these props via `toPhoneMockupProps`.
*   **Inline Identity + Diffed Autosave (`useAppearanceAutosave.ts`)**:
    *   Include `displayName`, `bio`, `location`, and `avatarUrl` in `customizerProfile` and in the autosave watch dependencies.
    *   Preserve explicit `null` when clearing `avatarUrl` (`p.avatarUrl !== undefined ? p.avatarUrl : null`).
    *   Compare current state against `lastSyncedSnapshotRef` so `PATCH /api/profile` sends only changed keys on each debounce flush, avoiding unintended `isAdvancedProfilePatch` 403 rejections when a free-tier user edits basic identity fields.
    *   Guard `showFooterBranding === false` inside `updateCreatorProfileWithValidation` (`profile-api.service.ts`) so server rejects removing branding when `!quotas.allowRemoveBranding` (clamping or returning 403 cleanly).
*   **Inline Upload Hook (`useInlineAvatarUpload.ts`)**: Encapsulate `uploadAppearanceImage(file, "avatar")` (`POST /api/upload?purpose=avatar`) and remove-avatar state inside `src/features/appearance/hooks/`, keeping `ProfileEditorCard` free of direct service imports per ESLint rules.

### 3. Bidirectional 1:1 Visual Parity (`shared/ui/phone/*` & `features/bio/*`)
*   **Shared Tokens Across Both Trees**:
    *   Update `PhoneProfileHeader` and `BioMainFrame` -> `ProfileCard` -> `ProfileAvatar`, `ProfileDetails`, `ProfileActionBar`, `ProfileStatsBar` to apply `textPrimaryStyle`, `textSecondaryStyle`, `displayNameStyle`, `bioStyle`, `bioLineHeightClass`, `headerAlign`, `avatarSize`, `avatarShadow`, `avatarGlow`, `showShareQr` (omit QR button completely when `false`), and `showLinksCount` (omit links stat pill completely when `false`).
    *   Update `PhoneLinksSection` (`PhoneInteractiveLink`, `PhoneBentoLinkCard`) and `BioLinksDeck` (`LinkButton`, `BentoLinkCard`) to forward `buttonHeightClass`, `buttonAlignClass`, and `buttonStyleOverride`.
    *   Update `SocialIconsRow` and a new `PhoneSocialsBar` to consume `appearance-social-styles.ts`.
*   **Modular Simulator Sections (`src/shared/ui/phone/`)**:
    *   Split `PhoneScreenContent.tsx` cleanly by adding `PhoneSocialsBar.tsx`, `PhoneStorePreviewCard.tsx`, `PhoneNewsletterPreviewCard.tsx`, `PhoneFooterBar.tsx`, and `PhoneAiCopilotPreview.tsx` (updating `PhoneBookingsBadge` with `bookingStyle` + sample state).
    *   For `store`, `booking`, and `newsletter`, render real preview summaries when configured or labeled sample preview cards (`"معاينة تجريبية"` / `"Sample preview"` / `"Aperçu exemple"`) when empty (`productsCount === 0`, `servicesCount === 0`, or `!newsletterEnabled`).
    *   Replace hardcoded Arabic labels in `PhoneScreenContent` / `PhoneFooterBar` with `useTranslation()` (`ar`/`en`/`fr`) and hide Report button when `!showFooterReport` (also fix `BioFooter.tsx` to accept `showReport` and `showBranding` / `hideBranding`).
*   **Click-in-Preview Section Focus**: Pass an optional `onFocusSection(sectionKey)` callback into `PhoneScreenContent` so clicking any rendered element in the Simulator expands and scrolls to the corresponding section in `ThemeCustomizer`.

### 4. Multi-Mode Preview Stage & `postMessage` Bridge
*   **`AppearancePreviewStage.tsx`**: Replaces the fixed phone block in `AppearanceWorkspace.tsx` with a sticky stage header supporting three viewports:
    1.  **Simulator (`340px`)**: Instant React simulator (`0ms`).
    2.  **Live WebView (`375px`)**: Real `/${username}?preview=true` inside a styled mobile viewport `iframe`.
    3.  **Desktop Bento (`1024px`)**: Real `/${username}?preview=true` inside a CSS-scaled `1024px` desktop browser frame, exercising responsive breakpoints (`sm:grid-cols-4` for `BENTO_2D`) accurately.
*   **Same-Origin `postMessage` Overlay (`BioPageContent.tsx`)**:
    *   When `isPreview === true`, `BioPageContent` emits a `ANLINKS_PREVIEW_READY` ping on mount and listens for `message` events where `event.origin === window.location.origin` and `event.data?.type === "ANLINKS_PREVIEW_STATE"`.
    *   Incoming valid `PreviewState` patches overlay the SSR props in local state immediately (`0ms`), enabling instant updates for profile identity, typography, social styles, module order/compactness, branding, and `BioAiAgentWidget` preview visibility (when `allowAiCopilot && showAiCopilot`).
    *   `PhoneWebviewIframe` / `AppearancePreviewStage` clears or re-sends state on iframe `onLoad` and keeps `isAutosave` fallback intact.

### 5. Studio UI Additions (`src/features/appearance/components/`)
*   Refactor `ProfileEditorCard.tsx` using `InlineIdentityFields.tsx` and `InlineAvatarUploader.tsx` (inline `displayName`, `bio`, `location` with character counters + avatar upload/remove + secondary link to `/dashboard/settings?tab=profile` for username/email/pixels).
*   Add `ContrastSafetyNotice.tsx` (non-blocking WCAG warning + 1-click Auto-Contrast adjustment).
*   Add `SocialBarControls.tsx` (inside `links` or `sections`), `ModulesCompactnessControls.tsx` (`storeStyle`, `bookingStyle`, `newsletterStyle`), and `BrandingCopilotControls.tsx` (`showFooterBranding` & `showAiCopilot` / `aiCopilotPosition` with entitlement upgrade badges when locked).

## Alternatives Considered

### Alternative A: Routing Inline Identity Edits Through `PUT /api/settings/profile`
*   **Pros**: Uses the existing Account Settings payload validator for both Studio and Settings tabs.
*   **Cons**: Requires `email` and `username` on every request, enforces current-password checks on email mutations, and applies a strict 10 requests/minute rate limit incompatible with 600ms debounced autosave.
*   **Reason for Rejection**: Rejected by author (`PATCH /api/profile` already accepts and validates `displayName`, `bio`, `location`, and `avatarUrl` with diff-based updates and without email/username re-submission).

### Alternative B: Replacing the Simulator with Only an `iframe` (or Database-Flush Reloads)
*   **Pros**: Avoids building sample module preview cards in `PhoneScreenContent` and avoids cross-frame `postMessage` synchronization.
*   **Cons**: Incurs SSR round-trip delay and visible flicker on every edit, hits PostgreSQL on rapid slider drags, and leaves unsaved edits invisible until the 600ms debounce + DB write completes.
*   **Reason for Rejection**: Rejected by author (`Simulator` remains the `0ms` default, paired with same-origin `postMessage` `ANLINKS_PREVIEW_STATE` updates in `Live WebView` and `Desktop Bento` iframes).

### Alternative C: Container Queries (`@container`) Without an `iframe` for Wide Bento Preview
*   **Pros**: Eliminates the preview `iframe` entirely.
*   **Cons**: Requires migrating all responsive Tailwind breakpoints across `features/bio/*` to `@container` queries and either breaks `src/shared/` ESLint isolation or duplicates full bio widgets into `shared/`.
*   **Reason for Rejection**: Rejected by author (a CSS-scaled `1024px` `iframe` exercises exact browser breakpoint CSS and real SSR DOM without crossing barrel boundaries).

### Alternative D: Hard-Blocking Low-Contrast Colors & Hiding Unconfigured/Unentitled Controls
*   **Pros**: Guarantees zero low-contrast states in DB and yields a shorter sidebar panel for free-plan users.
*   **Cons**: Locks color pickers mid-drag before contrast adjustments are chosen, hides monetization card layout/compactness until real products exist, and conceals upgrade capabilities (`allowRemoveBranding`, `allowAiCopilot`) from users.
*   **Reason for Rejection**: Rejected by author in favor of non-blocking `ContrastSafetyNotice` + 1-click Auto-Contrast, labeled sample preview cards when accounts have 0 items, and disabled upgrade-badged toggles enforced server-side.

--------------------------------------------------------------------------------

## Non-Functional Requirements

*   **Security & Cross-Frame Isolation**: `BioPageContent` accepts `ANLINKS_PREVIEW_STATE` `postMessage` updates **only** when `isPreview === true` and `event.origin === window.location.origin`, validates incoming `appearanceConfig` via `validateAppearanceConfigPatch`, and continues sanitizing URLs (`avatarUrl`, `coverBannerUrl`, `customBackground`) server-side inside `PATCH /api/profile`. Server-side entitlement checks remain authoritative on both `PATCH /api/profile` and SSR `/[username]`.
*   **Performance & Payload Budget**: `GET /api/profile` preview metadata queries run in parallel (`Promise.all`) using compact projections (at most 3 product summaries and scalar `servicesCount`), and `useAppearanceAutosave` sends diffed deltas against `lastSyncedSnapshotRef` so slider drags do not trigger unnecessary DB writes or false paid-theme checks.
*   **Maintainability & Modular Boundaries**: Every touched or created `.ts`/`.tsx` file stays strictly `<= 250` lines; UI components never call `fetch()` or `../services/*` directly; `src/shared/` stays free of `@/features/*` imports; all user-facing strings support `ar`, `en`, and `fr`.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

All tasks below execute inside one cohesive plan while keeping every touched or new `.ts`/`.tsx` file under `250` lines, preserving strict ESLint barrel boundaries, and maintaining full `ar`/`en`/`fr` translations.

### Target Files to Create/Modify

1. **`src/shared/types/appearance-config.types.ts` (Modify)**
   * **Type / Scope**: Shared TypeScript Contract.
   * **Rationale**: Add type unions and fields on `AppearanceConfig` for `socialIconShape` (`"circle" | "rounded" | "square" | "pill"`), `socialIconSize` (`"sm" | "md" | "lg"`), `socialIconColorMode` (`"theme" | "brand" | "accent" | "monochrome"`), module styles (`storeStyle`, `bookingStyle`, `newsletterStyle`: `"full" | "compact"`), footer branding (`showFooterBranding`), and AI Copilot controls (`showAiCopilot`, `aiCopilotPosition`).

2. **`src/shared/utils/appearance-config.defaults.ts` (Create)**
   * **Type / Scope**: Shared Defaults & Enums Module.
   * **Rationale**: Extract `DEFAULT_APPEARANCE_CONFIG` and allowed enum `Set`s out of `appearance-config.schema.ts` (which is at 244 lines) so expanding the schema never breaches the 250-line modular limit.

3. **`src/shared/utils/appearance-config.validators.ts` (Create)**
   * **Type / Scope**: Shared Config Validator.
   * **Rationale**: Extract `validateAppearanceConfigPatch`, numeric clamping helpers, hex validation, and `normalizeSectionOrder` from `appearance-config.schema.ts`, adding strict enum/boolean validation for all new Social, Module Compactness, Branding, and AI Copilot keys.

4. **`src/shared/utils/appearance-config.schema.ts` (Modify)**
   * **Type / Scope**: Shared Schema Entry Point.
   * **Rationale**: Re-export defaults and validators from modules (2) and (3) alongside `resolveAppearanceConfig` and `mergeAppearanceConfig` with zero breaking import changes.

5. **`src/shared/utils/appearance-social-styles.ts` (Create)**
   * **Type / Scope**: Shared Social Style Utility.
   * **Rationale**: Map `socialIconShape`, `socialIconSize`, and `socialIconColorMode` cleanly into container and icon classes/inline styles shared equally by `PhoneSocialsBar` and `SocialIconsRow`.

6. **`src/shared/utils/appearance-contrast.utils.ts` (Create)**
   * **Type / Scope**: Shared WCAG Contrast Calculator.
   * **Rationale**: Compute composited alpha luminance and WCAG AA contrast ratios for `textPrimaryColor`, `textSecondaryColor`, and `buttonTextColor` against composited surfaces, plus provide a lightness-adjustment helper for 1-click Contrast Remediation.

7. **`src/shared/utils/appearance-styles.resolver.ts` (Modify)**
   * **Type / Scope**: Shared Style Kernel.
   * **Rationale**: Extend `ComputedAppearanceStyles` and `computeAppearanceStyles` to output `textPrimaryStyle`, `textSecondaryStyle`, `displayNameStyle`, `bioStyle`, `bioLineHeightClass`, `headerContainerAlignClass`, `headerTextAlignClass`, `avatarShadowClass`, and delegate social styling to `appearance-social-styles.ts` without exceeding 250 lines.

8. **`src/features/settings/server/profile-api.service.ts` (Modify)**
   * **Type / Scope**: Backend Profile API Service.
   * **Rationale**: Extend `getCreatorProfileForSettings` with parallel lightweight `previewMeta` (`productsCount`, max 3 summary `products`, `servicesCount`, `newsletterEnabled`, `newsletterTitle`, `allowRemoveBranding`, `allowAiCopilot`), and enforce `allowRemoveBranding` / `allowAiCopilot` server-side inside `updateCreatorProfileWithValidation` when parsing `appearanceConfig`.

9. **`src/shared/preview/preview-mappers.ts` & `src/shared/preview/PreviewContext.tsx` & `src/shared/lib/preview.client.ts` (Modify)**
   * **Type / Scope**: Client Preview State & Hydrator.
   * **Rationale**: Add `location`, `productsCount`, `previewProducts`, `servicesCount`, `newsletterEnabled`, `newsletterTitle`, `allowRemoveBranding`, and `allowAiCopilot` to `PreviewState` and `toPhoneMockupProps`, and propagate them cleanly from `GET /api/profile`.

10. **`src/features/appearance/types/appearance.types.ts` (Modify)**
    * **Type / Scope**: Appearance Feature Types.
    * **Rationale**: Add `location` and nullable `avatarUrl` cleanly to `ProfileData` so `ThemeCustomizer` and `ProfileEditorCard` edit inline identity strongly typed.

11. **`src/features/appearance/hooks/useAppearanceAutosave.ts` (Modify)**
    * **Type / Scope**: Feature Autosave Hook.
    * **Rationale**: Include `displayName`, `bio`, `location`, and `avatarUrl` in `customizerProfile` and diffed autosave snapshots (`lastSyncedSnapshotRef` diffing against baseline so identity edits send only changed keys and never falsely trigger `isAdvancedProfilePatch`), plus preserve explicit `null` when clearing `avatarUrl`.

12. **`src/features/appearance/hooks/useInlineAvatarUpload.ts` (Create)**
    * **Type / Scope**: Feature Upload Hook.
    * **Rationale**: Encapsulate `uploadAppearanceImage(file, "avatar")` and banner image upload (`uploadAppearanceImage(file, "background")`) cleanly inside `hooks/` to satisfy `eslint.config.mjs` component-to-service boundaries.

13. **`src/features/appearance/components/profile/InlineIdentityFields.tsx` & `InlineAvatarUploader.tsx` & `ProfileEditorCard.tsx` (Create & Modify)**
    * **Type / Scope**: Appearance Identity Studio Components.
    * **Rationale**: Replace the read-only identity banner in `ProfileEditorCard` with inline editable `displayName` (`<=80`), `bio` (`<=500`), `location` (`<=80`) inputs with character counters, inline avatar upload/remove buttons backed by `useInlineAvatarUpload`, and keep a secondary link to `/dashboard/settings?tab=profile` for username/email/SEO/pixels.

14. **`src/features/appearance/components/studio/SocialBarControls.tsx` (Create)**
    * **Type / Scope**: Studio Visual Control Panel.
    * **Rationale**: Control `socialIconShape`, `socialIconSize`, and `socialIconColorMode` with live swatch/icon feedback.

15. **`src/features/appearance/components/studio/ModulesCompactnessControls.tsx` (Create)**
    * **Type / Scope**: Studio Visual Control Panel.
    * **Rationale**: Control `storeStyle`, `bookingStyle`, and `newsletterStyle` (`full` vs. `compact`), plus add banner image upload button in `HeaderBannerControls.tsx` (`Modify`).

16. **`src/features/appearance/components/studio/BrandingCopilotControls.tsx` (Create)**
    * **Type / Scope**: Studio Visual Control Panel.
    * **Rationale**: Control `showFooterBranding` (gated by `allowRemoveBranding`), `showAiCopilot`, and `aiCopilotPosition` (`bottom-end` / `bottom-start`), rendering disabled upgrade-badged toggles linking to `/pricing` when the plan lacks entitlements.

17. **`src/features/appearance/components/studio/ContrastSafetyNotice.tsx` (Create)**
    * **Type / Scope**: Studio Accessibility Helper.
    * **Rationale**: Evaluate composited WCAG AA contrast via `appearance-contrast.utils.ts`, show non-blocking warnings when text/buttons fail legibility thresholds, and offer a 1-click Auto-Contrast fix action.

18. **`src/features/appearance/components/ThemeCustomizer.tsx` (Modify)**
    * **Type / Scope**: Appearance Studio Orchestrator.
    * **Rationale**: Mount `ContrastSafetyNotice`, `SocialBarControls`, `ModulesCompactnessControls`, and `BrandingCopilotControls` across the accordion sections, and respond to click-in-preview focus events (`focusedSection`) by expanding and scrolling to the clicked section.

19. **`src/shared/ui/phone/phone-screen.types.ts` (Modify)**
    * **Type / Scope**: Phone Preview Contract.
    * **Rationale**: Extend `PhoneScreenContentProps` with `productsCount`, `previewProducts`, `newsletterEnabled`, `newsletterTitle`, `allowRemoveBranding`, `allowAiCopilot`, and `onFocusSection`.

20. **`src/shared/ui/phone/PhoneProfileHeader.tsx` & `PhoneLinksSection.tsx` & `PhoneBookingsBadge.tsx` & `PhoneInteractiveLink.tsx` & `PhoneBentoLinkCard.tsx` (Modify)**
    * **Type / Scope**: Shared Phone Simulator Subcomponents.
    * **Rationale**: Consume `textPrimaryStyle`, `textSecondaryStyle`, `displayNameStyle`, `bioStyle`, `bioLineHeightClass`, `headerAlign`, `avatarShadowClass`, `buttonHeightClass`, `buttonAlignClass`, `buttonStyleOverride`, `bookingStyle`, sample empty state, and `showShareQr` / `showLinksCount` pills; localize all remaining hardcoded Arabic text via `useTranslation()`.

21. **`src/shared/ui/phone/PhoneSocialsBar.tsx`, `PhoneStorePreviewCard.tsx`, `PhoneNewsletterPreviewCard.tsx`, `PhoneFooterBar.tsx`, `PhoneAiCopilotPreview.tsx` (Create)**
    * **Type / Scope**: Shared Phone Simulator Modular Sections.
    * **Rationale**: Extract modular `< 120`-line Simulator subcomponents so Store (`showStore` + live/sample items + `storeStyle`), Newsletter (`showNewsletter` + `newsletterStyle`), Socials (`appearance-social-styles.ts`), Footer (`showFooterBranding` / `showFooterReport` + localized copy), and AI Copilot (`showAiCopilot` + `aiCopilotPosition`) all render identically with click-in-preview `onFocusSection` hooks.

22. **`src/shared/ui/phone/PhoneScreenContent.tsx` & `PhoneWebviewIframe.tsx` & `PhoneMockup.tsx` (Modify)**
    * **Type / Scope**: Shared Phone Shell & Frame Bridge.
    * **Rationale**: Compose the extracted Phone subcomponents in `PhoneScreenContent` (`<= 200` lines), support desktop scaled width styling and `ANLINKS_PREVIEW_STATE` `postMessage` forwarding inside `PhoneWebviewIframe`, and allow toggling `viewport` (`mobile` vs `desktop`) in `PhoneMockup`.

23. **`src/features/appearance/components/AppearancePreviewStage.tsx` (Create) & `AppearanceWorkspace.tsx` (Modify)**
    * **Type / Scope**: Appearance Preview Stage.
    * **Rationale**: Provide the 3-mode stage switcher (**Simulator**, **Live WebView 375px**, **Desktop Bento 1024px scaled**) with same-origin `postMessage` streaming of live `PreviewState`, keeping `AppearanceWorkspace` modular and under 120 lines.

24. **`src/features/bio/components/profile/ProfileAvatar.tsx`, `ProfileDetails.tsx`, `ProfileActionBar.tsx`, `ProfileStatsBar.tsx` (Modify)**
    * **Type / Scope**: Public Bio Profile Header Components.
    * **Rationale**: Wire `avatarSize`, `avatarShadow`, `avatarGlow`, `textPrimaryStyle`, `textSecondaryStyle`, `displayNameStyle`, `bioStyle`, `bioLineHeightClass`, `headerAlign`, `showShareQr` (omit QR button completely when `false`), and `showLinksCount` (omit links stat badge when `false`).

25. **`src/features/bio/components/BioLinksDeck.tsx`, `LinkButton.tsx`, `BentoLinkCard.tsx`, `SocialIconsRow.tsx`, `BioFooter.tsx` (Modify)**
    * **Type / Scope**: Public Bio Deck, Socials & Footer Components.
    * **Rationale**: Forward `buttonHeightClass`, `buttonAlignClass`, and `buttonStyleOverride` to both `LinkButton` and `BentoLinkCard`; apply `appearance-social-styles.ts` inside `SocialIconsRow`; omit Report button in `BioFooter` when `showReport === false` and hide branding only when `allowRemoveBranding && !showFooterBranding`.

26. **`src/features/bio/components/BioDigitalStoreCard.tsx`, `BioBookingCard.tsx`, `BioNewsletterCard.tsx`, `BioAiAgentWidget.tsx` (Modify)**
    * **Type / Scope**: Public Bio Feature Cards & AI Copilot.
    * **Rationale**: Accept `compact` vs. `full` styling mode (`storeStyle`, `bookingStyle`, `newsletterStyle`) and `aiCopilotPosition` (`bottom-end` / `bottom-start`), and allow rendering `BioAiAgentWidget` in `?preview=true` mode when `allowAiCopilot && cfg.showAiCopilot` so Live WebView matches production.

27. **`src/features/bio/components/BioMainFrame.tsx` & `BioPageContent.tsx` & `ProfileCard.tsx` (Modify)**
    * **Type / Scope**: Public Bio Page Orchestrator.
    * **Rationale**: Consume the resolved `ComputedAppearanceStyles` consistently across `ProfileCard` and all section children, and implement the same-origin `window.postMessage` (`ANLINKS_PREVIEW_READY` / `ANLINKS_PREVIEW_STATE`) live state overlay inside `BioPageContent` when `isPreview === true`.

28. **`src/shared/i18n/dictionaries/ar.appearance.ts`, `en.appearance.ts`, `fr.appearance.ts` (Modify)**
    * **Type / Scope**: Localization Dictionaries (`ar`/`en`/`fr`).
    * **Rationale**: Add complete tri-lingual keys for inline identity inputs, social bar controls, module compactness, branding/copilot upgrade badges, WCAG contrast notices, preview stage switcher (`Simulator` / `Live WebView` / `Desktop Bento`), and simulator sample module badges.

29. **`tests/unit/appearance-config-studio.test.ts` & `tests/unit/bio-appearance-sync.test.tsx` & `tests/unit/appearance-contrast.test.ts` (Modify & Create)**
    * **Type / Scope**: Unit & Component Parity Tests.
    * **Rationale**: Verify validator bounds for all new `AppearanceConfig` keys, WCAG contrast math & auto-fix output, diffed identity `PATCH /api/profile` payload (including `avatarUrl: null` clearing and free-plan bypass), `PhoneScreenContent` & `BioMainFrame` rendering parity (hidden QR/Report omission, typography colors/sizes, social shapes/colors, sample modules), and run full `audit-v12-modular-structure.test.ts` (`<= 250` lines/file), `tsc --noEmit`, `eslint --max-warnings 0`, and `npm run build`.
