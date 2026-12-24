# Market-Entry Remediation Design (2026-12-18)

> **Status:** Ready for implementation
> **Related plan:** `docs/superpowers/plans/2026-12-18-market-entry-remediation.md`
> **Context:** Market competitiveness review of AN LINKS against Linktree, Beacons, Stan Store, and Taplink.

## 1. Problem

AN LINKS is feature-rich and Arabic-first, but it is not yet competitive in the market because:

1. The landing and features pages publish unverifiable social proof and unverified competitor claims (for example `50,000+` creators, `4.9/5` rating, named partners/testimonials, and claims about Linktree/Beacons behavior and latency). This creates legal, trust, and brand risk before launch.
2. The free plan is weaker than Linktree's free tier (5 links and 10% store commission vs. unlimited links and free selling), which suppresses top-of-funnel signups.
3. Marketing copy leads with generic "best platform" claims instead of the defensible wedge: Arabic-first RTL, local payment methods/currencies, and 0% platform commission on paid plans for creators selling digital products and consultations.
4. There is no automated production launch-readiness gate to catch localhost URLs, missing PSP/webhook credentials, storage/email misconfiguration, or sandbox flags.

## 2. Decisions

### D1 — Honest marketing claims (P0)
Remove all unverifiable proof and competitor comparison content from `/` and `/features`:
- Delete partner marquee and testimonials sections from the landing page.
- Replace `heroProof` with four verifiable facts: instant signup availability, Arabic/RTL, local payments, no credit card.
- Remove "50,000+" claims from the giant CTA, and remove "المنصة الأولى" / "#1" positioning.
- Remove the `AlternativeComparison` section and its competitor rows from `/features`.
- Remove stale navigation/footer links to `/#testimonials`.

### D2 — Competitive free plan (P0)
- Free plan: **15 active links** (was 5) and **5% store commission** (was 10%).
- Paid plans unchanged: Creator 25 links, Pro 100 links, Agency 9,999 (effectively unlimited); all paid plans remain **0% platform commission**.
- Paid prices unchanged: SAR 29 / 49 / 149 monthly; USD 8 / 14 / 39; AED 29 / 49 / 149; EGP 390 / 690 / 1,990.
- Values must match across Prisma seed data, shared pricing constants, landing pricing tiers, pricing comparison tables, ar/en/fr i18n dictionaries, admin defaults, and runtime quota fallbacks.
- Re-running `npm run seed` updates the existing database free-plan quota through the existing `PlanQuota.upsert` path.

### D3 — Clear Arabic-first commerce/consulting positioning (P0)
Landing hero and pricing copy must state the wedge in all three locales:
- Arabic-first UI with full RTL.
- Sell digital products and take 1:1 consultation bookings from one bio link.
- Local payment methods/currencies for the Gulf/Egypt market.
- 0% platform commission on paid plans.

### D4 — Automated launch-readiness gate (P0)
Add a dependency-free Node script and npm script `check:launch` that fails with actionable errors when:
- Production URL is missing, not HTTPS, or points at localhost.
- `NEXTAUTH_SECRET` is shorter than 32 chars, `PAYMENT_ENCRYPTION_KEY` is not 64 hex chars, or `DATABASE_URL` is missing/not Postgres.
- No complete PSP credential set is configured (Moyasar, Stripe, Tap, or Tamara).
- Storage (`S3_*`) or transactional email (`RESEND_API_KEY`, `EMAIL_FROM`) is incomplete.
- `CRON_SECRET` is missing/short, or sandbox checkout/seed flags are enabled in production.
- Secrets/keys are obvious placeholders (`dummy`, `change-me`, `example`, `your-`).

## 3. Out of Scope
- New product features or schema migrations.
- Live payment-provider integration code or real credential provisioning (handled in deployment ops).
- Marketing campaign execution, influencer outreach, and paid acquisition.
- Onboarding funnel instrumentation or new analytics tables.

## 4. Acceptance Criteria
- No banned fabricated claims, testimonial names, partner names, or competitor comparison claims remain in `src/features/landing/**`.
- Free plan quota is 15 links and 5% commission in seed data, runtime quota resolution, admin defaults, and all three locales' pricing/landing copy.
- Landing hero copy contains no "first/#1" claim and states Arabic/RTL, selling/consultations, local payments, and 0% paid-plan commission.
- `npm run check:launch` fails on invalid/placeholder/sandbox production env fixtures and passes on a complete production fixture.
- Target unit tests, `npx tsc --noEmit`, `npm run lint -- --max-warnings 0`, and `npm run build` pass.
- All modified files remain <= 250 lines per repo constraint.
