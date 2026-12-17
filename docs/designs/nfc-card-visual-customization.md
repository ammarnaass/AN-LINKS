# Full NFC Card Studio Visual Customization

* **Author:** Ammar
* **Status:** Proposed
* **Date:** 2026-12-16

--------------------------------------------------------------------------------

## Overview

The NFC Card Studio (`src/features/nfc-card/`) enables creators to customize physical smart cards and export print-ready CR80 artwork (`300 DPI` vector SVG and raster PNG). Today, visual customization is constrained to five material presets (`matte_black`, `brushed_metal`, `emerald_glass`, `pearl_minimal`, `royal_gold`), solid custom colors available only under `material === "custom"`, a fixed `56×56px` DOM / `124px` SVG profile avatar, and hardcoded branding, fonts, pattern opacity, and QR dimensions.

This design expands the studio into a synchronized multi-surface customization system. Creators gain control over card-specific media (dedicated photo/logo upload, size, shape, fit, and placement), independent front and back backgrounds (preset, solid, or two-stop angled gradient), front/back text color overrides, pattern opacity, typography, alignment, branding visibility, QR sizing, and back scan prompt text—with consistent output across 2D DOM preview, 3D viewer, Print Sheet preview, and 300 DPI CR80 vector/PNG exports.

## The Problem

1. **Restricted Color & Back-Face Styling**: `NfcCustomColorsBox.tsx` renders only when `card.material === "custom"`. Preset materials block color adjustments, and both card faces share identical surface/text colors across `NfcCardPreview.tsx`, `NfcCard3DViewer.tsx`, and `NfcPrintSheet.tsx`.
2. **Rigid Media Size & Logo Clipping**: `NfcCard` in `prisma/schema.prisma` stores no card image field; `toNfcCardDto` reads `Profile.avatarUrl` at a fixed `56×56px` frame (`CardFrontFace.tsx`) and `124px` (`nfc-svg-builder.utils.ts`). Furthermore, `/api/upload` square-crops all non-background uploads (`512×512`, `fit: "cover"`), clipping wide brand logos.
3. **Hardcoded Branding, Layout & Print Divergence**: `"AN LINKS"`, `"AN LINKS SMART NFC"`, font stacks, RTL text anchoring, pattern opacity, QR dimensions, and the back scan prompt (`"امسح الكود أو قرّب البطاقة"`) are hardcoded independently in React components and `nfc-svg-builder.utils.ts`. Material swatches are also duplicated between `nfc.types.ts` and `nfc-svg-palette.utils.ts`.
4. **Broken Image Embedding on Admin Exports**: `useAdminNfcOrders.ts` (`handleExportSnapshot`) invokes export utilities without `fetchImageBlob`, omitting creator photos/logos from admin print files, while external storage origins without CORS headers taint browser `<canvas>` exports.

## Goals

* **Media Customization**: Support uploading an independent NFC card photo or company logo (`/api/upload?purpose=nfc_media`, preserving aspect ratio and transparency), choosing `photoSource` (`profile` vs `custom`), `photoSize` (`sm` | `md` | `lg`), `photoShape` (`circle` | `rounded` | `square`), `photoFit` (`cover` | `contain`), and `photoPosition` (`auto` | `start` | `center` | `end` | `top`).
* **Unrestricted Surface & Pattern Styling**: Unlock front and back fill controls (`preset` | `solid` | `gradient` with two colors and angle), independent front/back text color overrides, pattern opacity (`0–100%`), and decoupled smart-chip badge visibility (`showChip`) regardless of active material preset.
* **Typography, Branding & Back-Face Freedom**: Add font preset selection (`cairo` | `tajawal` | `ibm_plex` | `inter` | `mono`), title scale (`sm` | `md` | `lg`), alignment (`auto` | `start` | `center` | `end`), toggles for `"AN LINKS"` header badge and bottom domain footer, QR size presets (`sm` | `md` | `lg`), and custom back scan prompt text.
* **Exact Print Geometry & Zero Regression**: Prevent collisions and trim clipping on horizontal (`1011×638px` at 300 DPI) and vertical (`638×1011px`) CR80 cards; ensure Admin and Creator exports embed images reliably; maintain strict `100%` backward compatibility for existing `NfcCard` database rows and historical `NfcCardOrder.designSnapshot` payloads; keep all modified/created files `<= 250` lines with `ar`/`en`/`fr` translations.

## Non-Goals

* Freeform pixel `(x, y)` drag-and-drop canvas editors or arbitrary multi-sticker layers (omitted to preserve deterministic CR80 anti-collision guarantees and responsive 2D/3D parity).
* Full photographic background cover uploads behind card typography in `v1` (background fills use curated material presets, solid hex colors, two-stop gradients, and scalable vector patterns to preserve print readability).
* Server-side Chromium/Puppeteer rendering or retroactive database backfills on historical `NfcCardOrder.designSnapshot` records.

## Open Questions

* **Question 1**: Should full photographic card backgrounds (custom raster background images behind front/back text) remain deferred after `v1` as agreed in `concepts_brief.md`, or does any production use case require background image uploads in this release?
* **Question 2**: For custom uploaded logos/photos (`purpose=nfc_media`), is reusing the existing `/api/upload` 2 MB image limit and WebP conversion sufficient, or are raw SVG uploads required? (Allowing raw SVG uploads would require SVG sanitization due to XSS risks; WebP/PNG raster conversion inside sharp avoids SVG script injection completely.)

## Critical User Journeys (CUJs)

### CUJ 1: Enlarge Logo/Photo and Style Front & Back Surfaces

* **Given**: An authenticated creator opens `/dashboard/nfc-card` and navigates to the Design tab.
* **When**: The creator uploads a horizontal company logo (`purpose=nfc_media`), sets `photoShape: "rounded"`, `photoFit: "contain"`, `photoSize: "lg"`, `photoPosition: "top"`, keeps `material: "emerald_glass"` on the front while setting a white solid fill with dark text on the back (`backBg`), adjusts pattern opacity to `30%`, and clicks Save.
* **Then**: The 2D preview, 3D viewer, and saved `NfcCard.designConfig` immediately reflect the enlarged non-cropped logo, front emerald styling, high-contrast white back face, and bounded layout margins across horizontal and vertical orientations without text/logo overlap.

### CUJ 2: Custom Typography, Branding Hiding & High-Res Print Export

* **Given**: The creator has configured a custom font (`tajawal`), centered alignment (`textAlign: "center"`), hidden header `"AN LINKS"` branding (`showBrandLogo: false`), enlarged back QR (`qrSize: "lg"`), and a custom Arabic back scan prompt.
* **When**: The creator opens the Print Studio modal (or an admin exports the creator's `NfcCardOrder` snapshot in `/admin`) and triggers SVG vector or `300 DPI` PNG export.
* **Then**: The exported CR80 vector SVG (free of `<foreignObject>`) and 300 DPI PNG embed the custom photo/logo via same-origin asset hydration without CORS canvas taint, display the custom typography/alignment/QR scale/prompt identically to the DOM preview, and clamp QR/barcode geometry inside safe print margins (`54px`).

### CUJ 3: Legacy Card & Historical Order Snapshot Backward Compatibility

* **Given**: An existing `NfcCard` database row or historical `NfcCardOrder.designSnapshot` JSON created prior to this feature has `designConfig: null` (or omitted).
* **When**: The creator views the card or an admin exports the historical order snapshot.
* **Then**: `resolveNfcDesignConfig()` hydrates deterministic legacy defaults (`photoSource: "profile"`, `photoSize: "md"`, `frontBg.mode: "preset"`, `backBg.mode: "preset"`, `showBrandLogo: true`, `qrSize: "md"`), rendering identical output to prior releases without visual drift.

## Technical Plan (Architecture)

### 1. System Data Flow & Unified Kernel

```text
  Creator Studio UI                 Admin Order Print Export
  (NfcDesignPanel)                  (useAdminNfcOrders)
         │                                   │
         │ PUT /api/nfc-card                 │ snapshotToCardDto()
         ▼                                   ▼
  updateUserNfcCard()               NfcCardConfigDTO + resolved designConfig
  (Zod merge + SQLite/PG Json?)              │
         │                                   ├─────────────────────────────┐
         ▼                                   ▼                             ▼
  DOM Preview & Print Sheet         CR80 Vector SVG Builder       Image Hydration
  - CardFrontFace / CardBackFace    - solveCr80FrontLayout()      - /api/nfc-card/asset-data
  - NfcCard3DViewer                 - solveCr80BackLayout()         (SSRF-allowlisted blob proxy)
  - NfcPrintSheet                   - resolveCardSurfaceTokens()  - Base64 data:image/* in SVG/PNG
```

Both DOM renderers (`CardFrontFace`, `CardBackFace`, `NfcCard3DViewer`, `NfcPrintSheet`) and the pure 300 DPI vector SVG builders (`nfc-svg-front.utils.ts`, `nfc-svg-back.utils.ts`) consume one shared TypeScript kernel:

1. **Normalization & Validation Kernel (`nfc-design-config.schema.ts`)**: Converts any partial or legacy `NfcCard` / `NfcDesignSnapshot` into a complete, strictly typed `NfcDesignConfig` object (`v: 1`). Validates hex colors (`#RRGGBB`), clamps numeric bounds (`patternOpacity` in `0..100`, gradient `angle` in `0..360`), truncates `backPrompt` (`<= 60` chars), and sanitizes `customPhotoUrl` against `/uploads/` or trusted HTTPS origins.
2. **Surface Style & Palette Kernel (`nfc-surface-style.utils.ts`)**: Single source of truth for material preset colors (`matte_black`, `brushed_metal`, `emerald_glass`, `pearl_minimal`, `royal_gold`, `custom`), front/back background fills (`preset`, `solid`, or 2-stop `gradient`), independent front/back text and muted colors, card corner radii (`rounded`, `pill`, `sharp`), smart-chip visibility (`showChip`), and normalized pattern opacity (`0.0–1.0`).
3. **CR80 Safe-Area Layout Solver (`nfc-layout-solver.utils.ts`)**: Computes deterministic coordinates in CR80 `300 DPI` space (`1011×638` horizontal, `638×1011` vertical) with `54px` outer safe margins, reserved top header band (`60px`), and reserved bottom footer band (`32px`). Clamps enlarged photo/logo frames (`sm: 96px`, `md: 124px`, `lg: 164px` horizontal / `180px` vertical) against minimum text width (`>= 180px`) and clamps back QR sizes (`sm: 190px`, `md: 240px`, `lg: 290px`) cleanly when `showBarcodeOnBack` is enabled.

### 2. Data Model & API Contracts

* **Prisma Schema (`prisma/schema.prisma`)**: Add one nullable `designConfig Json?` column to `model NfcCard` plus matching SQL migration parity (`0005_nfc_design_config`). Existing scalar columns (`material`, `accentColor`, `customBgColor`, `customTextColor`, `cardPattern`, `showAvatar`, etc.) remain unchanged.
* **Typed Config Schema (`NfcDesignConfig`, pseudocode)**:
  ```text
  NfcDesignConfig {
    v: 1
    photoSource: "profile" | "custom"
    customPhotoUrl: string | null
    photoSize: "sm" | "md" | "lg"
    photoShape: "circle" | "rounded" | "square"
    photoFit: "cover" | "contain"
    photoPosition: "auto" | "start" | "center" | "end" | "top"
    frontBg: { mode: "preset" | "solid" | "gradient", color1: hex, color2: hex, angle: 0..360 }
    backBg:  { mode: "preset" | "solid" | "gradient", color1: hex, color2: hex, angle: 0..360 }
    frontTextColor: hex | null
    backTextColor:  hex | null
    patternOpacity: 0..100
    showChip: boolean | null
    fontFamily: "cairo" | "tajawal" | "ibm_plex" | "inter" | "mono"
    titleSize: "sm" | "md" | "lg"
    textAlign: "auto" | "start" | "center" | "end"
    showBrandLogo: boolean
    showCardDomain: boolean
    qrSize: "sm" | "md" | "lg"
    backPrompt: string
  }
  ```
* **Snapshot Compatibility (`nfc-fulfillment.helper.ts`, `nfc-snapshot.mapper.ts`)**: `createNfcDesignSnapshot()` embeds resolved `designConfig` inside new `NfcCardOrder.designSnapshot` records; `snapshotToCardDto()` reads it through `resolveNfcDesignConfig()` so old orders hydrate exact legacy defaults.
* **Media Upload API (`POST /api/upload?purpose=nfc_media`)**: Extends `purpose` union in `validateAndProcessImage()` (`src/shared/utils/image-processor.ts`) to support `"nfc_media"` (`1024×1024`, `fit: "inside"`, preserving alpha channel in WebP without overwriting `Profile.avatarUrl`).
* **CORS-Free Asset Proxy (`GET /api/nfc-card/asset-data?url=...`)**: Requires authenticated user or admin session; restricts URL parameter strictly to local `/uploads/...` paths or hostname matching configured `S3_PUBLIC_URL` / `S3_ENDPOINT` (SSRF protection, rejecting loopback/private IPs and non-HTTP schemes); enforces `image/*` content type and `<= 5 MB` limit; wired into `fetchCorsImageBlob` in both `useNfcPrintExport.ts` and `useAdminNfcOrders.ts`.

### 3. Modular UI Architecture & Contrast Safety

* Refactor `NfcDesignPanel.tsx` into a compact accordion/section container (`<= 250` lines per module) composing four dedicated sub-components:
  1. `NfcMediaUploadBox.tsx`: Upload dedicated photo/logo (`/api/upload?purpose=nfc_media`), switch `profile` vs `custom`, configure `photoSize`, `photoShape`, `photoFit`, and `photoPosition`.
  2. `NfcSurfaceColorsBox.tsx`: Independent Front/Back fill mode (`preset`/`solid`/`gradient`), dual color stops + angle presets (`0°`/`45°`/`90°`/`135°`), front/back text colors, pattern opacity slider (`0–100%`), smart-chip toggle, and back-face legibility warning reusing `computeQrContrastRatio`.
  3. `NfcTypographyLayoutBox.tsx`: Font family selector, `titleSize` (`sm`/`md`/`lg`), `textAlign`, and visibility toggles for `"AN LINKS"` branding and domain footer.
  4. `NfcBackCustomizationBox.tsx`: Back QR size selector (`sm`/`md`/`lg`), custom `backPrompt` input (`<= 60` chars), plus back-face element toggles (`showQrOnBack`, `showBarcodeOnBack`).
* Localization parity across `src/shared/i18n/dictionaries/{ar,en,fr}.nfc.ts` with logical CSS classes only (`ms-*`, `me-*`, `text-start`) matching `tests/unit/i18n-rtl-components.test.tsx`.

## Alternatives Considered

### Alternative A: Adding 18–22 Individual Scalar Columns to `model NfcCard`

* **Pros**: Direct SQL column indexing and native Prisma column-level types without JSON parsing.
* **Cons**: Bloats the `NfcCard` table with UI-specific visual properties, requires repeated DDL migrations every time a new visual slider or font option is introduced, forces matching column expansion inside `NfcDesignSnapshot`, and complicates partial backward-compatible snapshot hydration.
* **Reason for Rejection**: Rejected by author: a single nullable Zod-validated `designConfig Json?` column (`v: 1`) preserves existing scalar columns cleanly, clones directly into `NfcCardOrder.designSnapshot`, and supports non-breaking future visual versions.

### Alternative B: Freeform Numeric `(x, y)` Pixel Drag-and-Drop Canvas Positioning

* **Pros**: Maximum arbitrary pixel placement flexibility anywhere on the card rectangle.
* **Cons**: Breaks deterministic layout safety between horizontal (`85.6×53.98mm`) and vertical (`53.98×85.6mm`) orientations, exposes enlarged avatars or QR codes to overlapping text or trim-bleed clipping at `300 DPI`, and requires maintaining a separate drag-and-drop coordinate runtime rather than clean Flexbox + SVG token parity.
* **Reason for Rejection**: Rejected by author: bounded semantic positioning (`auto`, `start`, `center`, `end`, `top`) paired with `solveCr80Layout` guarantees collision-free, print-safe CR80 output across 2D, 3D, and 300 DPI vector exports.

### Alternative C: Client Direct Cross-Origin Image Fetching (`fetch(url, { mode: "cors" })`) Only

* **Pros**: Zero additional Next.js API route handlers.
* **Cons**: Any external storage bucket without explicit `Access-Control-Allow-Origin` headers taints browser `<canvas>` during `300 DPI` PNG rasterization; additionally, `useAdminNfcOrders.ts` currently omits `fetchImageBlob`, causing missing logos/avatars on exported order print sheets.
* **Reason for Rejection**: Rejected by author: an SSRF-guarded same-origin endpoint (`/api/nfc-card/asset-data`) restricted to `/uploads/` and configured `S3_PUBLIC_URL` / `S3_ENDPOINT` hosts eliminates CORS taint across both Creator Studio and Admin Order Snapshot exports without adding server-side Chromium overhead.

### Alternative D: Reusing `purpose=avatar` Upload or Accepting Raw SVG Files

* **Pros**: Zero changes to `/api/upload` query validation.
* **Cons**: `validateAndProcessImage(..., "avatar")` forces a `512×512` `fit: "cover"` square crop that slices horizontal company logos; conversely, allowing raw unrasterized SVG uploads opens stored XSS vectors via embedded `<script>` or event handlers.
* **Reason for Rejection**: Rejected by author: adding `purpose=nfc_media` with `1024×1024` `fit: "inside"` WebP resizing preserves alpha transparency and rectangular logo proportions while neutralising SVG script execution risks.

### Alternative E: Gating Surface Colors Behind `material === "custom"`

* **Pros**: Keeps existing `NfcDesignPanel.tsx` conditional branch (`card.material === "custom"`) untouched.
* **Cons**: Forces creators to abandon metallic/emerald/gold preset bases to tweak a back-face color, gradient angle, or text contrast, contradicting the requirement that every visual detail be independently editable.
* **Reason for Rejection**: Rejected by author: always-editable `frontBg` / `backBg` overrides (`preset | solid | gradient`) compose directly on top of active material presets.

## Risks & Mitigations

* **Font divergence in browser SVG-to-Canvas rasterization**: Standalone `<svg>` blobs ignore Next.js external CSS fonts during PNG export. *Mitigation*: Pair curated cross-platform font stacks in pure SVG with cached Base64 `@font-face` WOFF2 embedding during 300 DPI rasterization.
* **Low QR / barcode legibility on custom back-face backgrounds**: Users picking dark or low-contrast `backBg` colors risk unscannable printed codes. *Mitigation*: Keep QR inside crisp padded white/configured containers and run `computeQrContrastRatio` warnings live against back-face/QR contrast.
* **SSRF via `/api/nfc-card/asset-data`**: Open URL proxy endpoints can probe internal networks if unvalidated. *Mitigation*: Require authenticated creator/admin session, reject non-HTTPS and private/loopback IPs, allow only relative `/uploads/...` or exact configured `S3_PUBLIC_URL` / `S3_ENDPOINT` origins, enforce `image/*` MIME checks and `5 MB` cap.

--------------------------------------------------------------------------------

## Non-Functional Requirements

* **Security & Privacy**: Dedicated card uploads reuse `POST /api/upload?purpose=nfc_media` (session-authenticated, same-origin CSRF-checked, rate-limited at `20 / 10 min`, sharp-validated against decompression bombs `> 4000px` and converted cleanly to WebP). `customPhotoUrl` rejects `javascript:`, `data:image/svg+xml`, and unallowlisted external origins; `GET /api/nfc-card/asset-data` enforces strict storage origin allowlisting and blocks loopback/RFC-1918 IPs; all user text inserted into exported SVG XML (`backPrompt`, `cardTitle`, `cardSubtitle`, SVG attributes) is escaped via `escapeXml()`.
* **Performance & Bundle Size**: `nfc-surface-style.utils.ts` and `nfc-layout-solver.utils.ts` are pure synchronous zero-dependency helpers. Live 2D/3D previews react instantaneously on state changes with zero extra network calls, and SVG rasterization reuses a bounded timeout (`AbortSignal` inside `loadImageForCanvas`) + in-memory WOFF2 font cache when exporting.
* **Rollout & Rollback**: Schema migration `0005_nfc_design_config` adds a nullable `designConfig Json?` column (`ALTER TABLE "NfcCard" ADD COLUMN "designConfig" JSONB`). Rollback requires no data rewrite because legacy rows (`designConfig: null`) and historical `NfcCardOrder.designSnapshot` records remain untouched.
* **Modularity & Localization**: Every created/modified source file respects `<= 250` lines with zero `any`, logical RTL/LTR CSS classes only (`ms-*`, `me-*`, `text-start`), and complete `ar`/`en`/`fr` key parity.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

### Target Files to Create / Modify (Unified List)

1. **`prisma/schema.prisma` & `prisma/migrations/0005_nfc_design_config/migration.sql` (Modify / Create)**
   * Add nullable `designConfig Json?` column to `model NfcCard` and matching PostgreSQL migration SQL (`check-migration-parity.sh` parity).
2. **`src/features/nfc-card/types/nfc-design-config.types.ts` (Create)**
   * Define TypeScript contracts for `NfcDesignConfig` (`v: 1`), `NfcSurfaceFill`, `NfcPhotoSize`, `NfcPhotoShape`, `NfcPhotoFit`, `NfcPhotoPosition`, `NfcFontPreset`, `NfcTitleSize`, `NfcTextAlign`, `NfcQrSize`, and `PartialNfcDesignConfig`.
3. **`src/features/nfc-card/types/nfc.types.ts` & `src/features/nfc-card/types/nfc-orders.types.ts` (Modify)**
   * Attach resolved `designConfig: NfcDesignConfig` to `NfcCardConfigDTO`, optional `designConfig?: PartialNfcDesignConfig` to `UpdateNfcCardInput`, and optional `designConfig?: NfcDesignConfig` to `NfcDesignSnapshot` (preserving snapshot backward compatibility).
4. **`src/features/nfc-card/utils/nfc-design-config.schema.ts` (Create)**
   * Implement Zod validation, deep partial merge (`mergeNfcDesignConfig`), `resolveNfcDesignConfig(rawConfig, legacyFields)`, and safe `customPhotoUrl` / hex color / numeric range sanitization (`patternOpacity`, `angle`, `backPrompt`).
5. **`src/features/nfc-card/utils/nfc-surface-style.utils.ts` (Create)**
   * Consolidate preset palette hex stops and compute front/back DOM CSS backgrounds (`preset` / `solid` / 2-stop `gradient`), text/muted classes/colors, card corner radii, smart-chip visibility (`showChip`), and normalized pattern opacity across 2D, 3D, Print Sheet, and SVG exports.
6. **`src/features/nfc-card/utils/nfc-layout-solver.utils.ts` & `src/features/nfc-card/utils/nfc-font-presets.utils.ts` (Create)**
   * Implement deterministic CR80 safe-area layout solver (`solveCr80FrontLayout`, `solveCr80BackLayout`) preventing avatar/logo/QR overlap with header, footer, and barcode across horizontal (`1011×638`) and vertical (`638×1011`) prints; map font presets cleanly for DOM & SVG exports.
7. **`src/features/nfc-card/utils/nfc-qr-live.utils.ts` (Modify)**
   * Update `buildNfcCardSavePayload()` to include `card.designConfig` in `PUT /api/nfc-card` save requests.
8. **`src/shared/utils/image-processor.ts` & `src/app/api/upload/route.ts` (Modify)**
   * Add `"nfc_media"` to `validateAndProcessImage()` (`1024×1024`, `fit: "inside"` WebP preserving alpha transparency) and wire `?purpose=nfc_media` in `POST /api/upload` with `nfc-media-` storage prefix.
9. **`src/app/api/nfc-card/asset-data/route.ts` (Create)**
   * Authenticated same-origin image proxy validating relative `/uploads/...` or configured storage hostnames (`S3_PUBLIC_URL` / `S3_ENDPOINT`), rejecting private IPs and oversized/non-image payloads.
10. **`src/features/nfc-card/server/nfc-card.mapper.ts`, `nfc-card.service.ts`, & `nfc-fulfillment.helper.ts` (Modify)**
    * Pass `row.designConfig` through `resolveNfcDesignConfig()` in `toNfcCardDto()`; validate and merge `input.designConfig` inside `updateUserNfcCard()`; embed `card.designConfig` inside `buildNfcDesignSnapshot()`.
11. **`src/features/admin/utils/nfc-snapshot.mapper.ts` & `src/features/admin/hooks/useAdminNfcOrders.ts` (Modify)**
    * Hydrate `designConfig` via `resolveNfcDesignConfig()` in `snapshotToCardDto()`, and pass same-origin/CORS `fetchImageBlob` into `exportNfcCardToHighResPng` / `exportNfcCardToSvg` inside `handleExportSnapshot`.
12. **`src/features/nfc-card/utils/nfc-svg-palette.utils.ts`, `nfc-svg-builder.utils.ts`, `nfc-svg-front.utils.ts`, `nfc-svg-back.utils.ts`, & `nfc-canvas-export.utils.ts` (Modify / Create)**
    * Split SVG front/back vector generation cleanly (`<= 250` lines each), consume `resolveCardSurfaceTokens()` + `solveCr80FrontLayout()` / `solveCr80BackLayout()`, embed `customPhotoUrl` (falling back to `avatarUrl`) with `photoShape`/`photoFit` SVG clipPaths, render optional branding/back prompt/scaled QR, and route `fetchCorsImageBlob` through `/api/nfc-card/asset-data` fallback on cross-origin failure.
13. **`src/features/nfc-card/components/CardFrontFace.tsx`, `CardBackFace.tsx`, `CardPatternOverlay.tsx`, `NfcCardPreview.tsx`, `NfcCard3DViewer.tsx`, & `NfcPrintSheet.tsx` (Modify)**
    * Replace hardcoded styles, single-face `customBgColor`, fixed `56×56px` avatar, fixed pattern opacity, and hardcoded `"AN LINKS"` / back scan text with unified tokens from `resolveCardSurfaceTokens()` and `designConfig` layout classes.
14. **`src/features/nfc-card/components/NfcDesignPanel.tsx`, `NfcMediaUploadBox.tsx`, `NfcSurfaceColorsBox.tsx`, `NfcTypographyLayoutBox.tsx`, `NfcBackCustomizationBox.tsx`, & `NfcCustomColorsBox.tsx` (Modify / Create / Refactor)**
    * Refactor `NfcDesignPanel.tsx` into collapsible section panels housing media upload + size/shape/fit/position controls, always-editable front/back fills + gradients + pattern opacity + chip toggle, typography/alignment/brand toggles, and back QR size + scan prompt + contrast guard.
15. **`src/shared/i18n/dictionaries/{ar,en,fr}.nfc.ts` (Modify)**
    * Add localized labels for all new design sections, controls, upload feedback, and back-face contrast hints in Arabic, English, and French.
16. **Verification & Tests (`tests/unit/nfc-design-customization.test.tsx`, `tests/unit/nfc-3d-and-print.test.tsx`, `tests/integration/phase30-nfc-studio.test.ts`) (Create / Modify)**
    * Unit-test schema normalization, legacy null hydration, CR80 anti-collision bounds on large avatars/QR codes, upload `nfc_media` aspect preservation, SSRF rejection on `/api/nfc-card/asset-data`, SVG export parity, and integration persistence via `updateUserNfcCard` + `buildNfcDesignSnapshot`.

### Verification Plan

* **Schema & Migration Parity**: `npx prisma validate` and `bash scripts/check-migration-parity.sh`.
* **Type Checking & Static Analysis**: `npx tsc --noEmit` and `npm run lint -- --max-warnings 0`.
* **Unit Tests**: `npx vitest run tests/unit/nfc-design-customization.test.tsx tests/unit/nfc-3d-and-print.test.tsx tests/unit/i18n-rtl-components.test.tsx tests/unit/batch14-layer-purity-and-queries.test.ts` plus full `npm run test:unit`.
* **Integration Tests**: `npx vitest run tests/integration/nfc-card.test.tsx tests/integration/phase30-nfc-studio.test.ts`.
* **Production Build**: `npm run build` (`0` errors across all routes).

--------------------------------------------------------------------------------

*Drafted with EGM*
