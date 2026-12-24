# Market-Entry & Launch Remediation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make AN LINKS launch-safe and price-competitive by removing unverifiable marketing claims, making the free plan competitive (15 links / 5% commission), aligning Arabic-first commerce positioning across all locales, and adding a production launch-readiness gate.

**Architecture:** Four independently verifiable changes in order: (1) content-honesty pass on landing/features pages, (2) free-plan policy propagated from seed data through runtime quota fallbacks, (3) copy propagation across landing + pricing dictionaries in ar/en/fr, (4) dependency-free Node launch gate with pure evaluator tests plus operations documentation.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript 5, Prisma 6, Vitest 3, ESLint 9 (`--max-warnings 0`), Node 22.

**Spec:** `docs/superpowers/specs/2026-12-18-market-entry-remediation-design.md`

## Global Constraints
- No fabricated metrics, named customers/partners, testimonials, or unverified competitor claims anywhere in user-facing marketing copy.
- Free plan = `maxLinks: 15`, `storeCommissionRate: 5.0`; Creator = `25`, Pro = `100`, Agency = `9999`; all paid plans `0%` commission.
- Paid prices unchanged: SAR `29 / 49 / 149` monthly, USD `8 / 14 / 39`, AED `29 / 49 / 149`, EGP `390 / 690 / 1990`.
- Every copy change must be applied consistently to Arabic, English, and French locales.
- Every modified `.ts`/`.tsx` file must remain `<= 250` lines; functions `< 40` lines.
- No secrets committed; launch readiness script validates env shape only.
- Full batch gate before each batch commit: `npx prisma validate && npx tsc --noEmit && npm run lint -- --max-warnings 0 && npm run test:unit && npm run build`.

## Review Focus
1. **Banned claims in secondary routes/components:** `/features` (`AlternativeComparison`, features-page i18n rows) and footer/mobile-drawer links still contain competitor/fake-proof claims even after hero cleanup — Task 1's static honesty test scans the entire `src/features/landing/**` tree.
2. **Free quota regression via runtime fallbacks:** Database-missing fallbacks in `active-subscription-quota.server.ts`, dashboard, settlement, appointments, payouts, and courses still default to `5` links / `10%` commission — Task 2's consistency test pins both imports and source fallback defaults.
3. **Locale drift:** Arabic copy updated to 15 links / 5% while en/fr pricing dictionaries, landing tiers, or FAQ still say 5 links / 10% commission — Task 3's locale test asserts all three locales.
4. **Existing databases retain old seeded quotas:** Constants alone do not update an existing deployment's `PlanQuota` row — Task 2 verifies seed upsert behavior and Task 4's runbook requires `npm run seed` after `prisma migrate deploy`.
5. **Localhost/placeholder env passes a naive check:** Launch gate must reject `http://localhost`, short secrets, placeholder strings, missing paired webhook secrets, and sandbox flags — Task 4 tests each failure mode directly against `evaluateLaunchReadiness`.

---

## Batch 1 (P0) — Honesty Pass, Free-Plan Economics, Positioning, Launch Gate

### Task 1: Remove Unverifiable Social Proof and Competitor Claims

**Files:**
- Create: `tests/unit/marketing-honesty.test.ts`
- Modify: `src/features/landing/constants/i18n/types.ts` (remove `LandingPartner`, `partners`, `testimonials`; change `heroProof`)
- Modify: `src/features/landing/constants/i18n/landing-ar.ts`
- Modify: `src/features/landing/constants/i18n/landing-en.ts`
- Modify: `src/features/landing/constants/i18n/landing-fr.ts`
- Modify: `src/features/landing/components/hero/HeroProofRow.tsx`
- Modify: `src/features/landing/components/LandingPageClient.tsx`
- Modify: `src/features/landing/components/LandingFooter.tsx:94` (`href="/#testimonials"` -> `href="/features"`)
- Modify: `src/features/landing/components/LandingMobileDrawer.tsx` (drop `testimonials` icon key)
- Modify: `src/features/landing/constants/landing-navigation.ts` (remove `testimonials` id/link)
- Modify: `src/features/landing/constants/i18n/index.ts` (remove deleted export)
- Modify: `src/features/landing/index.ts` (remove exports for deleted modules; export `faq-data`)
- Create: `src/features/landing/constants/faq-data.ts` (move `LandingFaq`/`LANDING_FAQS` from `testimonials-data.ts`)
- Delete: `src/features/landing/constants/testimonials-data.ts`
- Delete: `src/features/landing/constants/i18n/landing-testimonials-data.ts`
- Delete: `src/features/landing/components/PartnersMarqueeSection.tsx`
- Delete: `src/features/landing/components/TestimonialsSection.tsx`
- Modify: `src/features/landing/components/FeaturesPageClient.tsx` (remove `AlternativeComparison` import/render)
- Delete: `src/features/landing/components/AlternativeComparison.tsx`
- Modify: `src/features/landing/constants/features-data.ts` (remove `GLOBAL_ALTERNATIVES_COMPARISON` / `AlternativeComparisonRow` export)
- Modify: `src/features/landing/constants/i18n/features-page-ar.ts`, `features-page-en.ts`, `features-page-fr.ts` (remove `comparison` + `comparisonRows`)
- Modify: `src/features/landing/constants/i18n/types.ts` (remove `AlternativeComparisonRow`, `comparison`, `comparisonRows` from `FeaturesPageContent`)
- Modify: `tests/unit/landing-i18n.test.ts`, `tests/unit/landing-stitch-9-exact.test.ts`, `tests/unit/landing-stitch-9.test.ts`, `tests/unit/landing-mobile-drawer.test.tsx`, `tests/unit/features-page.test.ts`, `tests/unit/auth-and-marketing-pages-i18n.test.tsx`
- Modify: `src/shared/i18n/dictionaries/{ar,en,fr}.ts` (remove unused `nav.testimonials` key if no longer referenced)

**Interfaces:**
- Consumes: existing `getLandingContent(locale)`, `getFeaturesPageContent(locale)`, `LandingI18nContent` type.
- Produces:
  - `LandingI18nContent["heroProof"] = { available: string; rtl: string; localPayments: string; noCard: string }`
  - `LANDING_FAQS` exported from `src/features/landing/constants/faq-data.ts`
  - `LANDING_SECTION_LINKS` has exactly 4 entries: `features`, `live-demos`, `pricing`, `faq`.

- [ ] **Step 1: Write the failing static + render honesty test**

```ts
// tests/unit/marketing-honesty.test.ts
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { getLandingContent } from "@/features/landing/constants/i18n";

const BANNED = [
  "50,000", "50 ألف", "50 000", "4.9/5",
  "عبدالعزيز القرني", "نورة الصالح", "طارق الدوسري",
  "مدار تك", "أكاديمية نون", "شبكة أثر",
  "350ms - 800ms", "تُحتسب البوتات", "تنسيق مكسور مع الخطوط العربية",
  "PartnersMarqueeSection", "TestimonialsSection", "AlternativeComparison",
];

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

describe("marketing honesty", () => {
  it("contains no fabricated proof, testimonial names, or competitor claims in landing sources", () => {
    const files = walk("src/features/landing").filter((f) => /\.(ts|tsx)$/.test(f));
    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      for (const phrase of BANNED) expect(content, `${file} contains ${phrase}`).not.toContain(phrase);
    }
  });

  it("exposes only verifiable hero proof keys in every locale", () => {
    for (const locale of ["ar", "en", "fr"] as const) {
      const proof = getLandingContent(locale).heroProof;
      expect(Object.keys(proof).sort()).toEqual(["available", "localPayments", "noCard", "rtl"]);
    }
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/unit/marketing-honesty.test.ts`
Expected: FAIL because banned claims/files and old `heroProof` keys (`creatorsCount`, `rating`) still exist.

- [ ] **Step 3: Apply the honesty changes**

1. Update `src/features/landing/constants/i18n/types.ts`:
   - Delete `LandingPartner`.
   - Remove `partners` and `testimonials` blocks from `LandingI18nContent`.
   - Change `heroProof` to `{ available: string; rtl: string; localPayments: string; noCard: string }`.
2. Replace `heroProof` in `landing-ar.ts`, `landing-en.ts`, `landing-fr.ts` with:
   - ar: `{ available: "متاح للتسجيل الفوري", rtl: "عربي بالكامل • RTL", localPayments: "مدفوعات محلية: مدى و Apple Pay", noCard: "بدون بطاقة ائتمانية" }`
   - en: `{ available: "Available for instant signup", rtl: "Arabic-first • Full RTL", localPayments: "Local payments: Mada & Apple Pay", noCard: "No credit card required" }`
   - fr: `{ available: "Inscription immédiate disponible", rtl: "Arabe natif • RTL complet", localPayments: "Paiements locaux : Mada et Apple Pay", noCard: "Sans carte bancaire" }`
3. Remove `partners`/`testimonials` imports and blocks from all three landing locale files. Update `giantCta.badge`:
   - ar: `"ابدأ مجاناً اليوم — بدون بطاقة ائتمانية"`
   - en: `"Start free today — no credit card required"`
   - fr: `"Commencez gratuitement — sans carte bancaire"`
   Update `footer.description`:
   - ar: `"صفحة روابط عربية تجمع محتواك، تبيع منتجاتك الرقمية، وتستقبل حجوزات استشاراتك بمدفوعات محلية."`
   - en: `"An Arabic-first link page that brings your content together, sells your digital products, and takes consultation bookings with local payments."`
   - fr: `"Une page de liens en arabe qui rassemble votre contenu, vend vos produits numériques et reçoit vos réservations de consultation avec des paiements locaux."`
4. Rewrite `HeroProofRow.tsx` to render `proof.available` (existing `anlinks.dev/{handle}` badge), `proof.rtl` with icon `language`, `proof.localPayments` with icon `payments`, `proof.noCard` with icon `credit_card_off`.
5. Remove `PartnersMarqueeSection` and `TestimonialsSection` imports/JSX from `LandingPageClient.tsx`; delete both components and the two testimonial data files; move `LandingFaq`/`LANDING_FAQS` to `constants/faq-data.ts`; update index barrels.
6. Remove `testimonials` from `LandingSectionId`, `LANDING_SECTION_LINKS`, `LandingMobileDrawer` icon map, and footer social `href` (point to `/features`); remove `nav.testimonials` from ar/en/fr root dictionaries.
7. Remove `AlternativeComparison` from `FeaturesPageClient.tsx`, delete the component, remove `GLOBAL_ALTERNATIVES_COMPARISON`/`AlternativeComparisonRow` from `features-data.ts` and types, and remove `comparison`/`comparisonRows` from all three `features-page-*.ts` files.
8. Update affected tests: landing header expects 4 anchors (`/#features`, `/#live-demos`, `/#pricing`, `/#faq`) and no `testimonials`; `landing-i18n.test.ts` drops partners/testimonials assertions and asserts new `heroProof` keys; delete/replace `LANDING_TESTIMONIALS` tests; features-page tests assert no `rawabet/linktree/beacons` comparison rows.

- [ ] **Step 4: Run targeted tests to verify they pass**

Run: `npx vitest run tests/unit/marketing-honesty.test.ts tests/unit/landing-i18n.test.ts tests/unit/landing-stitch-9-exact.test.ts tests/unit/landing-stitch-9.test.ts tests/unit/landing-mobile-drawer.test.tsx tests/unit/features-page.test.ts tests/unit/auth-and-marketing-pages-i18n.test.tsx`
Expected: PASS (update any remaining expectation tied to removed sections in the same task).

- [ ] **Step 5: Commit**

```bash
git add -A src/features/landing src/shared/i18n/dictionaries tests/unit
git commit -m "fix(landing): remove unverifiable social proof and competitor claims"
```

---

### Task 2: Reprice Free Plan to 15 Links / 5% Commission Across Seed, Runtime, and Admin Defaults

**Files:**
- Create: `tests/unit/free-plan-quota-consistency.test.ts`
- Modify: `prisma/data/financials-plans.ts` (free plan: `maxLinks: 15`, `storeCommissionRate: 5.0`; keep all prices unchanged)
- Modify: `src/shared/constants/pricing-plans.ts` (free features list: `"حتى 15 رابطاً في الصفحة الرئيسية"`; optionally mention `"عمولة 5% على بيع المنتجات"`)
- Modify: `src/features/landing/constants/pricing-plans.ts` (comparison rows: free links `"حتى 15 رابطاً"`, free commerce `"عمولة 5%"`)
- Modify: `src/features/landing/constants/i18n/landing-pricing-tiers.ts` (free tier features mention 15 links in Ar/En/Fr)
- Modify: `src/shared/lib/active-subscription-quota.server.ts` (free fallbacks `maxLinks ?? 15`, `storeCommissionRate ?? 5.0` at both free branches)
- Modify: `src/features/dashboard/hooks/dashboard-plan.helper.ts` (`DEFAULT_PLAN.quotas.linksMax: 15`, `storeCommissionRate: 5.0`; fallback `isSub ? 5.0 : 5.0` -> `5.0`, links fallback `15`)
- Modify: `src/features/settings/server/payout-balance.helper.ts` (fallback commission `10.0` -> `5.0`)
- Modify: `src/features/appointments/server/services.service.ts` (fallback `(sub ? 5.0 : 10.0)` -> `5.0`)
- Modify: `src/features/payments/server/settlement.service.ts` (all fallback `10.0` -> `5.0`)
- Modify: `src/features/courses/server/recurring-renewal-tx.helper.ts` (fallback `{ storeCommissionRate: 10 }` -> `5`)
- Modify: `src/features/admin/components/payments/tabs/plans/PlanPricingCard.tsx` (default quota fallback `maxLinks: 15`, `storeCommissionRate: 5`)
- Modify: `src/features/admin/components/payments/tabs/PlanQuotasSubTab.tsx` (`DEFAULT_QUOTAS` `maxLinks: 15`, `storeCommissionRate: 5`)
- Modify: `tests/unit/audit-v6-subscriptions-quotas-and-ledger.test.ts` and any other test whose mocked/asserted free defaults change

**Interfaces:**
- Consumes: `SUBSCRIPTION_PLANS_SEED` from `prisma/data/financials-plans.ts`, `PRICING_PLANS`, `getLandingContent`, `getFeaturesPageContent`.
- Produces: free-plan policy values `maxLinks = 15`, `storeCommissionRate = 5.0` everywhere; paid plans unchanged with `storeCommissionRate = 0.0`.

- [ ] **Step 1: Write the failing consistency test**

```ts
// tests/unit/free-plan-quota-consistency.test.ts
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import { SUBSCRIPTION_PLANS_SEED } from "../../prisma/data/financials-plans";
import { PRICING_PLANS, COMPARISON_FEATURES } from "@/features/landing";
import { pricingTiersAr, pricingTiersEn, pricingTiersFr } from "@/features/landing/constants/i18n";

describe("free plan quota consistency", () => {
  it("seeds free plan as 15 links / 5% commission and keeps paid plans at 0%", () => {
    const free = SUBSCRIPTION_PLANS_SEED.find((p) => p.slug === "free")!;
    expect(free.quotas.maxLinks).toBe(15);
    expect(free.quotas.storeCommissionRate).toBe(5.0);
    for (const slug of ["creator", "pro", "agency"]) {
      expect(SUBSCRIPTION_PLANS_SEED.find((p) => p.slug === slug)!.quotas.storeCommissionRate).toBe(0.0);
    }
  });

  it("excludes legacy 5-link/10% free-tier defaults from runtime and admin fallbacks", () => {
    const files = [
      "src/shared/lib/active-subscription-quota.server.ts",
      "src/features/dashboard/hooks/dashboard-plan.helper.ts",
      "src/features/settings/server/payout-balance.helper.ts",
      "src/features/appointments/server/services.service.ts",
      "src/features/payments/server/settlement.service.ts",
      "src/features/admin/components/payments/tabs/plans/PlanPricingCard.tsx",
      "src/features/admin/components/payments/tabs/PlanQuotasSubTab.tsx",
    ];
    for (const file of files) {
      const src = fs.readFileSync(file, "utf8");
      expect(src, file).toContain("15");
      expect(src, file).toContain("5");
      expect(src, file).not.toMatch(/storeCommissionRate\s*[:=]\s*10/);
    }
  });

  it("keeps shared pricing constants in sync", () => {
    expect(PRICING_PLANS[0].features.join(" ")).toContain("15");
    const row = COMPARISON_FEATURES.find((r) => r.feature === "عدد الروابط")!;
    expect(row.free).toContain("15");
    expect(COMPARISON_FEATURES.find((r) => r.feature.includes("بيع المنتجات"))!.free).toContain("5%");
    for (const tiers of [pricingTiersAr, pricingTiersEn, pricingTiersFr]) {
      expect(tiers[0].features.map((f) => f.text).join(" ")).toContain("15");
    }
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/unit/free-plan-quota-consistency.test.ts`
Expected: FAIL showing seed `maxLinks` is 5 and `storeCommissionRate` is 10, and pricing copy still says 5/10%.

- [ ] **Step 3: Apply the free-plan changes**

1. In `prisma/data/financials-plans.ts`, change only the `free` plan quotas:
   ```ts
   maxLinks: 15,
   storeCommissionRate: 5.0,
   ```
   Leave `creator` (25), `pro` (100), `agency` (9999) and all `prices` arrays untouched.
2. Update all runtime/admin fallback defaults listed in **Files** to `15` links / `5.0` commission; leave paid fallbacks (`?? 50`, `?? 5.0` for subscribed users) intact.
3. Update `PRICING_PLANS[0].features` in `src/shared/constants/pricing-plans.ts` to include `"حتى 15 رابطاً في الصفحة الرئيسية"` and `"بيع المنتجات الرقمية بعمولة 5%"`. Update `COMPARISON_FEATURES` in `src/features/landing/constants/pricing-plans.ts` (free links `"حتى 15 رابطاً"`, free commerce `"عمولة 5%"`) and the free-tier feature text in `landing-pricing-tiers.ts` for Ar/En/Fr to 15 links.
4. Do **not** edit prices. Verify seed data still has SAR `29/49/149`, USD `8/14/39`, AED `29/49/149`, EGP `390/690/1990`.
5. Update existing tests that assert old default values (run `npm run test:unit` if unsure) and confirm `prisma/seed-financials.ts` still uses `update: p.quotas` in `planQuota.upsert` so re-seeding updates existing databases.

- [ ] **Step 4: Run targeted tests to verify they pass**

Run: `npx vitest run tests/unit/free-plan-quota-consistency.test.ts tests/unit/dashboard-actions.test.ts tests/unit/audit-v6-subscriptions-quotas-and-ledger.test.ts tests/unit/order-refund-and-bump-settlement.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add prisma/data/financials-plans.ts src tests/unit
git commit -m "feat(pricing): raise free plan to 15 links and 5% commission"
```

---

### Task 3: Align Arabic-First Positioning and Pricing Copy Across ar/en/fr

**Files:**
- Create: `tests/unit/pricing-copy-consistency.test.ts`
- Modify: `src/shared/i18n/dictionaries/ar.ts`, `en.ts`, `fr.ts` (`hero.badge`, `titlePart1`, `titleHighlight`, `titlePart2`, `subtitle`)
- Modify: `src/shared/i18n/dictionaries/ar.pricing.ts`, `en.pricing.ts`, `fr.pricing.ts` (free plan features, comparison rows, FAQ answers, remove `"روابط المائية"` -> `"AN LINKS"`)
- Modify: `src/features/landing/constants/i18n/landing-ar.ts`, `landing-en.ts`, `landing-fr.ts` (FAQ free-tier answer, `features.title/subtitle`, `pricing.subtitle`)
- Modify: `src/features/landing/constants/i18n/landing-pricing-tiers.ts` (add 5% commission mention to free tier in all locales)
- Modify: `src/features/landing/constants/faq-data.ts` (FAQ 1 mentions 15 links; if commission copy exists, 5%)
- Modify: `tests/unit/landing-i18n.test.ts`, `tests/unit/pricing-page.test.ts`, `tests/unit/pricing-disclosure-and-i18n.test.tsx` if copy assertions exist

**Interfaces:**
- Consumes: Task 2 quota values (15 links, 5% free commission, 0% paid commission).
- Produces: exact hero copy in ar/en/fr and consistent pricing/FAQ copy across all locales.

- [ ] **Step 1: Write the failing copy consistency test**

```ts
// tests/unit/pricing-copy-consistency.test.ts
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import { getLandingContent } from "@/features/landing/constants/i18n";
import { arPricingPage } from "@/shared/i18n/dictionaries/ar.pricing";
import { enPricingPage } from "@/shared/i18n/dictionaries/en.pricing";
import { frPricingPage } from "@/shared/i18n/dictionaries/fr.pricing";

const rootDicts = ["ar", "en", "fr"].map((l) => fs.readFileSync(`src/shared/i18n/dictionaries/${l}.ts`, "utf8"));
const pricingDicts = [arPricingPage, enPricingPage, frPricingPage];
const pricingSources = ["ar", "en", "fr"].map((l) =>
  fs.readFileSync(`src/shared/i18n/dictionaries/${l}.pricing.ts`, "utf8")
);

describe("positioning and pricing copy consistency", () => {
  it("removes #1/first claims from every hero dictionary", () => {
    for (const src of rootDicts) {
      expect(src).not.toMatch(/#1|الأولى|La plateforme #1/);
    }
  });

  it("states Arabic-first commerce, local payments, and paid-plan 0% commission in every hero", () => {
    const heroBlock = (src: string) => src.slice(src.indexOf("hero:"), src.indexOf("auth:", src.indexOf("hero:")));
    expect(heroBlock(rootDicts[0])).toContain("RTL");
    expect(heroBlock(rootDicts[0])).toContain("مدفوعات محلية");
    expect(heroBlock(rootDicts[0])).toContain("0%");
    expect(heroBlock(rootDicts[1])).toContain("RTL");
    expect(heroBlock(rootDicts[1])).toContain("local payments");
    expect(heroBlock(rootDicts[1])).toContain("0%");
    expect(heroBlock(rootDicts[2])).toContain("RTL");
    expect(heroBlock(rootDicts[2])).toContain("paiements locaux");
    expect(heroBlock(rootDicts[2])).toContain("0 %");
  });

  it("contains no legacy 5-link or 10%-commission free-plan copy in pricing/landing locales", () => {
    for (const src of pricingSources) {
      expect(src).not.toMatch(/حتى 5 روابط|Up to 5 links|Jusqu'à 5 liens|عمولة 10%|10% fee|10 % commission/);
      expect(src).not.toContain("روابط المائية");
    }
    for (const page of pricingDicts) {
      expect(page.plans.free.features.join(" ")).toMatch(/15/);
      expect(page.comparison.rows.map((r) => `${r.free}`).join(" ")).toMatch(/5\s?%/);
    }
    for (const locale of ["ar", "en", "fr"] as const) {
      const content = getLandingContent(locale);
      const freeTierText = content.pricing.tiers[0].features.map((f) => f.text).join(" ");
      const faqText = content.faq.items.map((f) => `${f.question} ${f.answer}`).join(" ");
      expect(freeTierText).toContain("15");
      expect(`${freeTierText} ${faqText}`).not.toMatch(/حتى 5 روابط|Up to 5|Jusqu'à 5|عمولة 10%|10% fee|10 % commission/);
    }
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/unit/pricing-copy-consistency.test.ts`
Expected: FAIL on `#1`/`الأولى`, missing local-payments/0% hero copy, and legacy 5-link/10% strings.

- [ ] **Step 3: Apply the copy updates**

1. Replace hero blocks in `src/shared/i18n/dictionaries/{ar,en,fr}.ts`:
   - ar:
     ```ts
     badge: "✨ منصة عربية لروابط البايو والبيع والاستشارات",
     titlePart1: "روابطك ومنتجاتك واستشاراتك",
     titleHighlight: "في رابط واحد",
     titlePart2: "بمدفوعات محلية",
     subtitle: "اجمع روابطك، وبِع منتجاتك الرقمية، واستقبل حجوزات الاستشارات — بواجهة عربية كاملة RTL ومدفوعات محلية، مع عمولة 0% على الباقات المدفوعة.",
     ```
   - en:
     ```ts
     badge: "✨ Arabic-first link-in-bio, digital products & consultations",
     titlePart1: "Your links, products and consultations",
     titleHighlight: "in one link",
     titlePart2: "with local payments",
     subtitle: "Bring your links together, sell digital products and take consultation bookings — with full RTL Arabic UI, local payments, and 0% platform fees on paid plans.",
     ```
   - fr:
     ```ts
     badge: "✨ Liens bio, produits numériques et consultations en arabe",
     titlePart1: "Vos liens, produits et consultations",
     titleHighlight: "en un seul lien",
     titlePart2: "avec paiements locaux",
     subtitle: "Rassemblez vos liens, vendez vos produits numériques et recevez vos réservations de consultation — interface arabe RTL complète, paiements locaux et 0 % de commission sur les offres payantes.",
     ```
2. Update pricing dictionaries (`ar/en/fr.pricing.ts`):
   - Free feature: `"حتى 15 رابطاً في الصفحة الرئيسية"` / `"Up to 15 bio links"` / `"Jusqu'à 15 liens sur votre page"`.
   - Comparison rows: free links `15` and free commerce commission `5%` / `5 %` in all locales.
   - FAQ free answer mentions 15 links and 5% store commission.
   - Replace `"إزالة علامة روابط المائية"` with `"إزالة علامة AN LINKS"`.
3. Update `landing-pricing-tiers.ts` free tier features in Ar/En/Fr: 15 links + `"بيع المنتجات الرقمية بعمولة 5%"` / `"Sell digital products with 5% fee"` / `"Vente de produits numériques avec 5 % de commission"` (add to each locale's feature array).
4. Update `landing-{ar,en,fr}.ts`: FAQ free answer to 15 links / 5% commission; `features.title/subtitle` remove superlative "تتفوق على كافة منصات الروابط التقليدية" and replace with:
   - ar title: `"صُممت لصانع المحتوى العربي الذي يبيع ويحجز ويبني علامته"`
   - en title: `"Built for Arabic creators who sell, book, and build their brand"`
   - fr title: `"Conçu pour les créateurs arabes qui vendent, prennent des rendez-vous et bâtissent leur marque"`
   Keep subtitles factual (features, not superiority claims); adjust existing en/fr subtitle to match meaning.
5. Update `faq-data.ts` FAQ 1 (`حتى 15 رابطاً ... وعمولة 5% على بيع المنتجات الرقمية`). Verify `src/features/landing/constants/pricing-plans.ts` still matches Task 2's 15-link / 5% comparison values.

- [ ] **Step 4: Run targeted tests to verify they pass**

Run: `npx vitest run tests/unit/pricing-copy-consistency.test.ts tests/unit/free-plan-quota-consistency.test.ts tests/unit/landing-i18n.test.ts tests/unit/pricing-page.test.ts tests/unit/pricing-disclosure-and-i18n.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src tests/unit
git commit -m "fix(pricing): align Arabic-first positioning and pricing copy across locales"
```

---

### Task 4: Add Production Launch-Readiness Gate and Runbook

**Files:**
- Create: `scripts/lib/launch-readiness.mjs`
- Create: `scripts/check-launch-readiness.mjs`
- Create: `tests/unit/launch-readiness.test.ts`
- Modify: `package.json` (add `"check:launch": "node scripts/check-launch-readiness.mjs"`)
- Modify: `docs/OPERATIONS.md` (add "Launch Readiness Gate" section)

**Interfaces:**
- Consumes: environment variables documented in `.env.example` and `docs/VERCEL_DEPLOYMENT.md`.
- Produces:
  - `evaluateLaunchReadiness(env: Record<string, string | undefined>) -> { ok: boolean; errors: string[]; warnings: string[] }`
  - CLI `npm run check:launch` prints JSON `{ ok, errors, warnings }` and exits `0` iff `ok === true`.

- [ ] **Step 1: Write the failing evaluator test**

```ts
// tests/unit/launch-readiness.test.ts
import { describe, it, expect } from "vitest";
// @ts-expect-error JS ESM module without declaration file
import { evaluateLaunchReadiness } from "../../scripts/lib/launch-readiness.mjs";

const validEnv = {
  NODE_ENV: "production",
  NEXTAUTH_URL: "https://anlinks.dev",
  NEXT_PUBLIC_APP_URL: "https://anlinks.dev",
  NEXTAUTH_SECRET: "a".repeat(48),
  PAYMENT_ENCRYPTION_KEY: "0123456789abcdef".repeat(4),
  DATABASE_URL: "postgresql://user:pass@db.example.com:5432/an_links",
  MOYASAR_SECRET_KEY: "sk_live_abc123",
  MOYASAR_WEBHOOK_SECRET: "whsec_live_abc123",
  S3_ENDPOINT: "https://r2.example.com",
  S3_BUCKET: "an-links-media",
  S3_ACCESS_KEY_ID: "AKIAEXAMPLEKEY",
  S3_SECRET_ACCESS_KEY: "s3-secret-value",
  S3_PUBLIC_URL: "https://media.anlinks.dev",
  RESEND_API_KEY: "re_live_abc123",
  EMAIL_FROM: "AN LINKS <noreply@anlinks.dev>",
  CRON_SECRET: "cron-secret-1234567890",
};

describe("evaluateLaunchReadiness", () => {
  it("passes a complete production env", () => {
    const result = evaluateLaunchReadiness(validEnv);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("rejects localhost/non-HTTPS public URLs", () => {
    expect(evaluateLaunchReadiness({ ...validEnv, NEXTAUTH_URL: "http://localhost:3000" }).ok).toBe(false);
    expect(evaluateLaunchReadiness({ ...validEnv, NEXT_PUBLIC_APP_URL: "http://anlinks.dev" }).ok).toBe(false);
  });

  it("rejects missing PSP credentials or unpaired webhook secret", () => {
    const { MOYASAR_SECRET_KEY, MOYASAR_WEBHOOK_SECRET, ...noPsp } = validEnv;
    expect(evaluateLaunchReadiness(noPsp).ok).toBe(false);
    expect(evaluateLaunchReadiness({ ...validEnv, MOYASAR_WEBHOOK_SECRET: undefined }).ok).toBe(false);
  });

  it("rejects placeholder secrets and short keys", () => {
    expect(evaluateLaunchReadiness({ ...validEnv, NEXTAUTH_SECRET: "short" }).ok).toBe(false);
    expect(evaluateLaunchReadiness({ ...validEnv, PAYMENT_ENCRYPTION_KEY: "dummy".repeat(12) }).ok).toBe(false);
    expect(evaluateLaunchReadiness({ ...validEnv, MOYASAR_SECRET_KEY: "pk_test_dummy_sample" }).ok).toBe(false);
  });

  it("rejects enabled sandbox checkout flags in production", () => {
    expect(evaluateLaunchReadiness({ ...validEnv, ALLOW_SANDBOX_CHECKOUT: "true" }).ok).toBe(false);
    expect(evaluateLaunchReadiness({ ...validEnv, ALLOW_NFC_SANDBOX_CHECKOUT: "true" }).ok).toBe(false);
  });

  it("warns for optional scaling/auth services without failing", () => {
    const result = evaluateLaunchReadiness({ ...validEnv, UPSTASH_REDIS_REST_URL: undefined });
    expect(result.ok).toBe(true);
    expect(result.warnings.join(" ")).toContain("UPSTASH_REDIS_REST_URL");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/unit/launch-readiness.test.ts`
Expected: FAIL with module not found for `scripts/lib/launch-readiness.mjs`.

- [ ] **Step 3: Implement the pure evaluator and CLI**

1. `scripts/lib/launch-readiness.mjs` exports `evaluateLaunchReadiness(env = process.env)`:
   - Helper `missing(list)` filters empty/whitespace values.
   - Error checks:
     - `NODE_ENV === "production"`.
     - `NEXTAUTH_URL` and `NEXT_PUBLIC_APP_URL`: valid `https://` URL, hostname not in `localhost`, `127.0.0.1`, `::1`.
     - `NEXTAUTH_SECRET` length >= 32.
     - `PAYMENT_ENCRYPTION_KEY` matches `/^[0-9a-f]{64}$/i`.
     - `DATABASE_URL` starts with `postgres://` or `postgresql://`.
     - At least one complete provider set: `[MOYASAR_SECRET_KEY, MOYASAR_WEBHOOK_SECRET]`, `[STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET]`, `[TAP_SECRET_KEY, TAP_WEBHOOK_SECRET]`, or `[TAMARA_API_TOKEN]` (Tamara alone counts as complete).
     - Required storage: `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_URL`.
     - Required email: `RESEND_API_KEY`, `EMAIL_FROM`.
     - `CRON_SECRET` length >= 16.
     - No placeholder values in secret-like envs: case-insensitive match `/dummy|change-me|example|your-|replace-with|pk_test_/` on `NEXTAUTH_SECRET`, `PAYMENT_ENCRYPTION_KEY`, PSP keys/webhook secrets, `S3_SECRET_ACCESS_KEY`, `RESEND_API_KEY`, `CRON_SECRET`. Note: valid fixture `S3_ACCESS_KEY_ID: "AKIAEXAMPLEKEY"` is not checked for placeholder; only values in checked list.
     - Sandbox flags `ALLOW_SANDBOX_CHECKOUT`, `ALLOW_NFC_SANDBOX_CHECKOUT`, `ALLOW_PRODUCTION_SEED` must not equal `"true"` (case-insensitive).
   - Warnings:
     - Missing `UPSTASH_REDIS_REST_URL` or `UPSTASH_REDIS_REST_TOKEN` -> warning naming each.
     - Missing both `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` -> warning "Google OAuth not configured".
     - `EMAIL_FROM` missing `@` -> warning.
   - Return `{ ok: errors.length === 0, errors, warnings }`; deduplicate errors.
2. `scripts/check-launch-readiness.mjs`:
   - `#!/usr/bin/env node`
   - imports `evaluateLaunchReadiness`, runs on `process.env`, `console.log(JSON.stringify(result, null, 2))`, `if (!result.ok) { console.error("Launch readiness check failed:", result.errors.join("; ")); process.exit(1); }`.
3. Add `"check:launch": "node scripts/check-launch-readiness.mjs"` to `package.json` scripts.
4. Append to `docs/OPERATIONS.md` a "Launch Readiness Gate" section with exact commands:
   ```bash
   npx prisma migrate deploy
   npm run seed   # applies free plan 15 links / 5% commission via PlanQuota.upsert
   npm run check:launch
   curl -fsS "https://anlinks.dev/api/health" | jq
   ```
   Include checklist: production URL HTTPS, PSP live keys + webhook secret, one end-to-end payment test, S3 media upload test, verification/password-reset email test, `/api/health` returns 200 with `"status":"healthy"` and `"storageConfigured":true`, cron GitHub Actions `APP_URL`/`CRON_SECRET` configured.

- [ ] **Step 4: Run targeted tests to verify they pass**

Run: `npx vitest run tests/unit/launch-readiness.test.ts`
Expected: PASS. Also run `node -e "import('./scripts/lib/launch-readiness.mjs').then(m => console.log(m.evaluateLaunchReadiness({}).ok))"` and expect `false`.

- [ ] **Step 5: Commit**

```bash
git add package.json scripts tests/unit/launch-readiness.test.ts docs/OPERATIONS.md
git commit -m "feat(ops): add production launch readiness gate"
```

---

## Final Verification

- [ ] Run the full gate:
  ```bash
  npx prisma validate
  npx tsc --noEmit
  npm run lint -- --max-warnings 0
  npm run test:unit
  npm run build
  ```
  Expected: all pass with zero warnings.
- [ ] Run `npm run seed` against the target database and confirm the free plan row now has `maxLinks = 15` and `storeCommissionRate = 5`.
- [ ] Review `git diff --stat` and confirm every modified `.ts`/`.tsx` file is `<= 250` lines:
  ```bash
  wc -l $(git diff --name-only -- '*.ts' '*.tsx')
  ```
