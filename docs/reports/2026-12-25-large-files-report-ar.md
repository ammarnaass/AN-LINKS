# تقرير جرد شامل لكل الملفات الكبيرة الحجم (Exhaustive Large Files Report)

**التاريخ:** 2026-12-25 (النسخة النهائية بعد إتمام جميع الموجات 1 و2 و3 و4)  
**المشروع:** AN LINKS (Next.js 15 + React 19 + TypeScript + Prisma)  
**المعيار المرجعي:** [`feature-modular-structure`](../../skills/feature-modular-structure/SKILL.md) — الملف المثالي `<= 150` سطراً، الحد الأقصى الصارم `250` سطراً، والدالة المستهدفة `< 40` سطراً.  
**نطاق الفحص:** كامل شجرة العمل الحالية مع استبعاد المجلدات المولّدة والنسخ الجانبية (`node_modules`, `.next`, `.git`, `coverage`, `dist`, `build`, `.vercel`, `graphify-out`, `.worktrees`, `.superpowers`, `.agents`).

---

## 1. الملخص التنفيذي

| النطاق | إجمالي الملفات | `> 250` سطراً | `200–250` سطراً | `180–199` سطراً | `151–179` سطراً | `<= 150` سطراً |
|---|---:|---:|---:|---:|---:|---:|
| **`src/`** (`.ts` / `.tsx` / `.css`) | **1,630** | **0** | **24** | **31** | **106** | **1,469** (90.1%) |
| **`prisma/`** (`.prisma` / `.sql` / `.ts`) | **31** | **2** | — | — | — | *(إجمالي `> 150`: **7**)* |
| **`tests/`** (`.ts` / `.tsx`) | **267** | **49** | — | — | — | *(إجمالي `> 150`: **122**)* |
| **`scripts/`** (`.ts` / `.sh`) | **5** | **0** | — | — | — | *(إجمالي `> 150`: **1**)* |
| **`docs/`** (`.md`) | **65** | — | — | — | — | *(`>= 250`: **22** | `>= 300`: **12**)* |
| **`public/`** (أصول ثابتة) | **6** | — | — | — | — | *(`>= 100 KB`: **1**)* |

> [!TIP]
> **تم تصفير جميع الملفات غير القاموسية `>= 200` سطراً في كامل `src/`! ✅ (`0` ملفات من أصل `1,630`)**
> بعد إتمام الموجات **1 + 2 + 3 + 4** (تقسيم **37** ملف كود كبير + أضخم ملف اختبار `1,610` أسطر + تحسين وتقليص أصل `public/anlinks-brand-showcase` بنسبة **90%**)، لم يبقَ فوق `200` سطراً سوى **24** قاموس ترجمة (`i18n/dictionaries`) فقط!

### توزيع ملفات `src/` الأكبر من 150 سطراً حسب الفئة (`161` ملفاً)

| الفئة | الإجمالي | `200–250` | `180–199` | `151–179` | إجمالي الأسطر |
|---|---:|---:|---:|---:|---:|
| قواميس ترجمة (`i18n-dict`) | 42 | 24 | 3 | 15 | 8,292 |
| خدمات وسيرفر (`server`) | 52 | 0 | 17 | 35 | 8,874 |
| مكوّنات واجهة (`ui`) | 40 | 0 | 3 | 37 | 6,583 |
| أدوات ومخططات (`utils`) | 8 | 0 | 3 | 5 | 1,414 |
| خطافات (`hooks`) | 5 | 0 | 1 | 4 | 816 |
| ثوابت (`constants`) | 5 | 0 | 0 | 5 | 813 |
| أدوات ترجمة (`i18n-util`) | 4 | 0 | 2 | 2 | 717 |
| مكتبات مشتركة (`shared-lib`) | 4 | 0 | 1 | 3 | 682 |
| أنواع (`types`) | 1 | 0 | 1 | 0 | 185 |

### توزيع الحجم حسب الميزات والوحدات (`src/features/*` + `shared/` + `app/`)

| الوحدة / الميزة | الملفات | إجمالي الأسطر | `> 250` | `200–250` | `180–199` | `151–179` | أكبر ملف (سطر) |
|---|---:|---:|---:|---:|---:|---:|---:|
| `src/shared` | 241 | 24,241 | 0 | 24 | 9 | 25 | 247 |
| `nfc-card` | 120 | 10,624 | 0 | 0 | 4 | 8 | 198 |
| `products` | 30 | 2,903 | 0 | 0 | 3 | 3 | 192 |
| `appointments` | 67 | 6,718 | 0 | 0 | 2 | 6 | 184 |
| `links` | 47 | 3,978 | 0 | 0 | 2 | 5 | 198 |
| `subscriptions` | 34 | 2,575 | 0 | 0 | 2 | 3 | 185 |
| `settings` | 106 | 9,289 | 0 | 0 | 1 | 9 | 180 |
| `bio` | 79 | 6,646 | 0 | 0 | 1 | 9 | 184 |
| `auth` | 68 | 5,589 | 0 | 0 | 1 | 3 | 194 |
| `newsletter` | 27 | 2,403 | 0 | 0 | 1 | 3 | 185 |
| `orders` | 28 | 2,361 | 0 | 0 | 1 | 3 | 197 |
| `courses` | 28 | 2,351 | 0 | 0 | 1 | 0 | 183 |
| `dashboard` | 21 | 1,576 | 0 | 0 | 1 | 1 | 180 |
| `payments` | 15 | 1,415 | 0 | 0 | 1 | 1 | 194 |
| `webhooks` | 9 | 728 | 0 | 0 | 1 | 1 | 192 |
| `admin` | 265 | 20,577 | 0 | 0 | 0 | 4 | 168 |
| `src/app` | 196 | 8,996 | 0 | 0 | 0 | 1 | 161 |
| `landing` | 77 | 4,808 | 0 | 0 | 0 | 7 | 175 |
| `appearance` | 55 | 4,465 | 0 | 0 | 0 | 8 | 172 |
| `analytics` | 24 | 2,051 | 0 | 0 | 0 | 1 | 167 |
| `notifications` | 19 | 1,304 | 0 | 0 | 0 | 1 | 159 |
| `affiliate` | 18 | 1,260 | 0 | 0 | 0 | 1 | 167 |
| `ai` | 13 | 1,017 | 0 | 0 | 0 | 1 | 166 |
| `social-commerce` | 13 | 810 | 0 | 0 | 0 | 0 | 136 |
| `crm` | 11 | 676 | 0 | 0 | 0 | 1 | 157 |
| `scarcity` | 8 | 415 | 0 | 0 | 0 | 1 | 178 |
| `domains` | 7 | 379 | 0 | 0 | 0 | 0 | 142 |
| `integrations` | 2 | 54 | 0 | 0 | 0 | 0 | 53 |
| `src/types` | 1 | 36 | 0 | 0 | 0 | 0 | 36 |
| `src/middleware.ts` | 1 | 12 | 0 | 0 | 0 | 0 | 12 |

---

## 2. ملفات `src/` غير القاموسية في نطاق `200–250` سطراً (`0` ملفاً — مكتمل 100% ✅)

لا توجد أي ملفات غير قاموسية `>= 200` سطراً متبقية في `src/`.

## 3. قواميس الترجمة في نطاق `200–250` سطراً (`24` ملفاً — P3 بيانات)

| # | الملف | الأسطر | الحجم |
|---:|---|---:|---:|
| 1 | `src/shared/i18n/dictionaries/ar.admin.ts` | 247 | 13.9 KB |
| 2 | `src/shared/i18n/dictionaries/fr.admin.ts` | 247 | 10.6 KB |
| 3 | `src/shared/i18n/dictionaries/en.admin.ts` | 247 | 10.0 KB |
| 4 | `src/shared/i18n/dictionaries/ar.appearance.ts` | 229 | 12.1 KB |
| 5 | `src/shared/i18n/dictionaries/fr.appearance.ts` | 229 | 9.4 KB |
| 6 | `src/shared/i18n/dictionaries/en.appearance.ts` | 229 | 8.7 KB |
| 7 | `src/shared/i18n/dictionaries/ar.admin-ops.ts` | 223 | 12.0 KB |
| 8 | `src/shared/i18n/dictionaries/fr.admin-ops.ts` | 223 | 9.4 KB |
| 9 | `src/shared/i18n/dictionaries/en.admin-ops.ts` | 223 | 8.9 KB |
| 10 | `src/shared/i18n/dictionaries/ar.dashboard.ts` | 221 | 12.3 KB |
| 11 | `src/shared/i18n/dictionaries/fr.dashboard.ts` | 221 | 9.4 KB |
| 12 | `src/shared/i18n/dictionaries/en.dashboard.ts` | 221 | 8.7 KB |
| 13 | `src/shared/i18n/dictionaries/ar.nfc.ts` | 215 | 12.6 KB |
| 14 | `src/shared/i18n/dictionaries/fr.nfc.ts` | 215 | 10.0 KB |
| 15 | `src/shared/i18n/dictionaries/en.nfc.ts` | 215 | 9.3 KB |
| 16 | `src/shared/i18n/dictionaries/ar.settings.ts` | 214 | 15.3 KB |
| 17 | `src/shared/i18n/dictionaries/fr.settings.ts` | 214 | 11.2 KB |
| 18 | `src/shared/i18n/dictionaries/en.settings.ts` | 214 | 10.9 KB |
| 19 | `src/shared/i18n/dictionaries/ar.ts` | 205 | 8.4 KB |
| 20 | `src/shared/i18n/dictionaries/fr.ts` | 205 | 7.2 KB |
| 21 | `src/shared/i18n/dictionaries/en.ts` | 205 | 6.6 KB |
| 22 | `src/shared/i18n/dictionaries/ar.settings-store.ts` | 201 | 13.9 KB |
| 23 | `src/shared/i18n/dictionaries/fr.settings-store.ts` | 201 | 10.7 KB |
| 24 | `src/shared/i18n/dictionaries/en.settings-store.ts` | 201 | 10.0 KB |

## 4. قائمة المراقبة الكاملة: ملفات `src/` في نطاق `180–199` سطراً (`31` ملفاً)

| # | الملف | الأسطر | الحجم | الفئة |
|---:|---|---:|---:|---|
| 1 | `src/shared/i18n/utils/public-api-i18n.ts` | 198 | 12.1 KB | `i18n-util` |
| 2 | `src/features/links/server/links-route.helper.ts` | 198 | 8.1 KB | `server` |
| 3 | `src/features/nfc-card/components/BarcodeAndQrPanel.tsx` | 198 | 7.8 KB | `ui` |
| 4 | `src/features/orders/server/order-capture-tx.helper.ts` | 197 | 7.7 KB | `server` |
| 5 | `src/features/payments/server/psp-refund.service.ts` | 194 | 6.6 KB | `server` |
| 6 | `src/features/auth/server/edge-middleware.helper.ts` | 194 | 6.3 KB | `server` |
| 7 | `src/features/nfc-card/utils/nfc-surface-style.utils.ts` | 194 | 5.2 KB | `utils` |
| 8 | `src/features/products/server/order-bump.service.ts` | 192 | 8.1 KB | `server` |
| 9 | `src/features/nfc-card/utils/nfc-layout-solver.utils.ts` | 192 | 7.0 KB | `utils` |
| 10 | `src/features/webhooks/server/webhook-outbox.service.ts` | 192 | 5.6 KB | `server` |
| 11 | `src/shared/lib/rate-limiter.ts` | 191 | 5.7 KB | `shared-lib` |
| 12 | `src/shared/currency/UserCurrencyProvider.tsx` | 189 | 6.1 KB | `ui` |
| 13 | `src/shared/i18n/dictionaries/ar.extra.ts` | 188 | 13.3 KB | `i18n-dict` |
| 14 | `src/shared/i18n/dictionaries/fr.extra.ts` | 188 | 10.5 KB | `i18n-dict` |
| 15 | `src/shared/i18n/dictionaries/en.extra.ts` | 188 | 9.5 KB | `i18n-dict` |
| 16 | `src/features/products/server/checkout-fulfillment.service.ts` | 186 | 6.4 KB | `server` |
| 17 | `src/features/links/server/links-mutation.service.ts` | 185 | 8.4 KB | `server` |
| 18 | `src/features/subscriptions/components/CheckoutPageClient.tsx` | 185 | 7.2 KB | `ui` |
| 19 | `src/features/newsletter/server/email-drip.service.ts` | 185 | 6.9 KB | `server` |
| 20 | `src/features/products/server/creator-coupon.service.ts` | 185 | 6.3 KB | `server` |
| 21 | `src/shared/utils/url-sanitizer.ts` | 185 | 5.8 KB | `utils` |
| 22 | `src/shared/server/currency-catalog.server.ts` | 185 | 5.5 KB | `server` |
| 23 | `src/features/nfc-card/types/nfc.types.ts` | 185 | 4.9 KB | `types` |
| 24 | `src/features/appointments/server/booking-notifications.service.ts` | 184 | 6.2 KB | `server` |
| 25 | `src/features/bio/server/profile.service.ts` | 184 | 5.2 KB | `server` |
| 26 | `src/features/appointments/server/booking-portal.helper.ts` | 183 | 7.1 KB | `server` |
| 27 | `src/features/courses/server/course-enrollment.service.ts` | 183 | 5.3 KB | `server` |
| 28 | `src/shared/i18n/utils/public-html-locale.ts` | 181 | 7.2 KB | `i18n-util` |
| 29 | `src/features/subscriptions/server/subscription-checkout-exec.helper.ts` | 180 | 8.1 KB | `server` |
| 30 | `src/features/settings/server/payouts.service.ts` | 180 | 6.1 KB | `server` |
| 31 | `src/features/dashboard/hooks/dashboard-plan.helper.ts` | 180 | 5.7 KB | `hooks` |

## 5. قائمة كاملة بملفات `src/` في نطاق `151–179` سطراً (`106` ملفاً)

| # | الملف | الأسطر | الحجم | الفئة |
|---:|---|---:|---:|---|
| 1 | `src/features/scarcity/utils/geo-pricing.utils.ts` | 178 | 5.1 KB | `utils` |
| 2 | `src/features/bio/components/BioProductCheckoutForm.tsx` | 177 | 7.2 KB | `ui` |
| 3 | `src/features/nfc-card/components/NfcOrderFormFields.tsx` | 177 | 6.2 KB | `ui` |
| 4 | `src/features/orders/server/checkout-claim.service.ts` | 177 | 6.2 KB | `server` |
| 5 | `src/shared/i18n/dictionaries/ar.bio.ts` | 176 | 10.3 KB | `i18n-dict` |
| 6 | `src/shared/i18n/dictionaries/fr.bio.ts` | 176 | 8.4 KB | `i18n-dict` |
| 7 | `src/shared/i18n/dictionaries/en.bio.ts` | 176 | 7.9 KB | `i18n-dict` |
| 8 | `src/features/auth/server/auth.options.ts` | 176 | 5.7 KB | `server` |
| 9 | `src/features/products/server/vault-download.service.ts` | 175 | 7.8 KB | `server` |
| 10 | `src/features/landing/constants/i18n/landing-pricing-tiers.ts` | 175 | 7.2 KB | `constants` |
| 11 | `src/features/products/server/bio-checkout-exec.helper.ts` | 175 | 7.2 KB | `server` |
| 12 | `src/features/nfc-card/utils/nfc-canvas-export.utils.ts` | 175 | 5.7 KB | `utils` |
| 13 | `src/features/bio/hooks/useBioDigitalStore.ts` | 174 | 7.2 KB | `hooks` |
| 14 | `src/features/landing/components/LandingMobileDrawer.tsx` | 174 | 6.3 KB | `ui` |
| 15 | `src/features/nfc-card/utils/nfc-svg-palette.utils.ts` | 174 | 5.9 KB | `utils` |
| 16 | `src/features/appointments/server/appointments.scheduler.ts` | 174 | 4.8 KB | `server` |
| 17 | `src/shared/i18n/utils/settings-validation-i18n.ts` | 173 | 9.9 KB | `i18n-util` |
| 18 | `src/features/appearance/components/studio/HeaderBannerControls.tsx` | 172 | 7.3 KB | `ui` |
| 19 | `src/features/products/server/products-crud.service.ts` | 171 | 8.5 KB | `server` |
| 20 | `src/features/bio/components/BioStoreProductCard.tsx` | 171 | 6.8 KB | `ui` |
| 21 | `src/features/bio/components/booking/BookingConfirmationStep.tsx` | 171 | 6.6 KB | `ui` |
| 22 | `src/features/bio/components/LinkButton.tsx` | 171 | 5.9 KB | `ui` |
| 23 | `src/features/auth/server/credentials-authorize.helper.ts` | 171 | 5.6 KB | `server` |
| 24 | `src/features/bio/components/BentoLinkCard.tsx` | 170 | 5.3 KB | `ui` |
| 25 | `src/features/appearance/server/profile-validation.helper.ts` | 169 | 7.4 KB | `server` |
| 26 | `src/features/newsletter/server/broadcast-dispatch.helper.ts` | 169 | 6.1 KB | `server` |
| 27 | `src/features/admin/components/payments/modals/PlanEditorModal.tsx` | 168 | 7.2 KB | `ui` |
| 28 | `src/shared/lib/currency-units.ts` | 168 | 4.8 KB | `shared-lib` |
| 29 | `src/features/settings/server/payout-balance.helper.ts` | 167 | 7.5 KB | `server` |
| 30 | `src/features/dashboard/components/DashboardPlanPopover.tsx` | 167 | 7.0 KB | `ui` |
| 31 | `src/features/analytics/server/analytics-breakdown-math.helper.ts` | 167 | 6.3 KB | `server` |
| 32 | `src/features/nfc-card/components/NfcCardStudio.tsx` | 167 | 5.9 KB | `ui` |
| 33 | `src/features/bio/components/booking/BookingClientForm.tsx` | 167 | 5.8 KB | `ui` |
| 34 | `src/features/affiliate/server/creator-affiliate.service.ts` | 167 | 5.2 KB | `server` |
| 35 | `src/shared/i18n/dictionaries/ar.studio.ts` | 166 | 9.7 KB | `i18n-dict` |
| 36 | `src/shared/i18n/dictionaries/fr.studio.ts` | 166 | 8.1 KB | `i18n-dict` |
| 37 | `src/shared/i18n/dictionaries/en.studio.ts` | 166 | 7.4 KB | `i18n-dict` |
| 38 | `src/features/ai/server/ai-bio-agent.service.ts` | 166 | 5.9 KB | `server` |
| 39 | `src/shared/lib/money/currency-math.ts` | 166 | 5.6 KB | `shared-lib` |
| 40 | `src/shared/i18n/dictionaries/ar.pricing.ts` | 165 | 10.1 KB | `i18n-dict` |
| 41 | `src/shared/i18n/utils/studio-api-i18n.ts` | 165 | 9.1 KB | `i18n-util` |
| 42 | `src/shared/i18n/dictionaries/fr.pricing.ts` | 165 | 7.6 KB | `i18n-dict` |
| 43 | `src/shared/i18n/dictionaries/en.pricing.ts` | 165 | 7.0 KB | `i18n-dict` |
| 44 | `src/features/appointments/components/ServiceFormModal.tsx` | 165 | 6.8 KB | `ui` |
| 45 | `src/features/landing/components/PricingCard.tsx` | 165 | 5.7 KB | `ui` |
| 46 | `src/features/links/server/link-validation.helper.ts` | 164 | 5.7 KB | `server` |
| 47 | `src/features/settings/server/profile.service.ts` | 164 | 5.3 KB | `server` |
| 48 | `src/features/links/server/links-crud.service.ts` | 163 | 6.6 KB | `server` |
| 49 | `src/features/nfc-card/components/NfcPrintSheet.tsx` | 163 | 5.8 KB | `ui` |
| 50 | `src/features/newsletter/components/NewsletterBioCardCustomizer.tsx` | 162 | 7.7 KB | `ui` |
| 51 | `src/features/appearance/components/studio/LinksButtonsControls.tsx` | 162 | 6.8 KB | `ui` |
| 52 | `src/shared/utils/appearance-config.validators.ts` | 162 | 5.8 KB | `utils` |
| 53 | `src/features/appearance/components/GradientBuilder.tsx` | 162 | 5.6 KB | `ui` |
| 54 | `src/features/appointments/server/bookings.service.ts` | 162 | 5.5 KB | `server` |
| 55 | `src/shared/ui/PwaInstallPrompt.tsx` | 162 | 5.4 KB | `ui` |
| 56 | `src/features/auth/server/password-reset.service.ts` | 162 | 4.8 KB | `server` |
| 57 | `src/features/appearance/components/ThemeCustomizer.tsx` | 161 | 7.4 KB | `ui` |
| 58 | `src/features/settings/components/subscription/SubscriptionActivePlanCard.tsx` | 161 | 6.3 KB | `ui` |
| 59 | `src/features/nfc-card/components/CardFrontFace.tsx` | 161 | 5.9 KB | `ui` |
| 60 | `src/app/layout.tsx` | 161 | 5.4 KB | `ui` |
| 61 | `src/features/landing/constants/i18n/landing-ar.ts` | 160 | 9.9 KB | `constants` |
| 62 | `src/shared/i18n/dictionaries/ar.portals.ts` | 160 | 9.6 KB | `i18n-dict` |
| 63 | `src/shared/i18n/dictionaries/fr.portals.ts` | 160 | 7.7 KB | `i18n-dict` |
| 64 | `src/features/landing/constants/i18n/landing-fr.ts` | 160 | 7.5 KB | `constants` |
| 65 | `src/shared/i18n/dictionaries/en.portals.ts` | 160 | 7.2 KB | `i18n-dict` |
| 66 | `src/features/landing/constants/i18n/landing-en.ts` | 160 | 7.1 KB | `constants` |
| 67 | `src/features/appearance/components/profile/ProfileBadgeControls.tsx` | 160 | 6.9 KB | `ui` |
| 68 | `src/features/payments/server/psp-adapters.service.ts` | 160 | 6.6 KB | `server` |
| 69 | `src/features/bio/components/BioMainFrame.tsx` | 160 | 6.2 KB | `ui` |
| 70 | `src/features/nfc-card/components/NfcSettingsPanel.tsx` | 159 | 6.5 KB | `ui` |
| 71 | `src/features/bio/components/BioPageContent.tsx` | 159 | 6.2 KB | `ui` |
| 72 | `src/features/notifications/server/web-push.service.ts` | 159 | 4.8 KB | `server` |
| 73 | `src/features/admin/components/payments/modals/plans/PlanGeneralFields.tsx` | 158 | 5.6 KB | `ui` |
| 74 | `src/features/appointments/server/booking-capture-effects.helper.ts` | 158 | 5.5 KB | `server` |
| 75 | `src/features/settings/server/two-factor.service.ts` | 158 | 5.5 KB | `server` |
| 76 | `src/features/nfc-card/hooks/useNfcCardStudio.ts` | 158 | 5.1 KB | `hooks` |
| 77 | `src/features/landing/constants/i18n/types.ts` | 158 | 3.0 KB | `constants` |
| 78 | `src/features/appointments/server/booking-lock.helper.ts` | 157 | 5.8 KB | `server` |
| 79 | `src/features/crm/server/audience-crm.service.ts` | 157 | 5.4 KB | `server` |
| 80 | `src/features/subscriptions/server/webhook-lifecycle.service.ts` | 157 | 5.3 KB | `server` |
| 81 | `src/shared/lib/crypto.ts` | 157 | 4.7 KB | `shared-lib` |
| 82 | `src/features/orders/server/order-refund.service.ts` | 156 | 7.7 KB | `server` |
| 83 | `src/features/settings/server/profile-api.service.ts` | 156 | 6.3 KB | `server` |
| 84 | `src/features/subscriptions/server/expire-subscriptions.helper.ts` | 156 | 5.9 KB | `server` |
| 85 | `src/features/admin/server/financials/plans.service.ts` | 156 | 5.5 KB | `server` |
| 86 | `src/features/webhooks/server/ssrf-fetch.service.ts` | 156 | 4.7 KB | `server` |
| 87 | `src/features/appointments/server/services.service.ts` | 155 | 6.2 KB | `server` |
| 88 | `src/features/links/components/LinkScheduleAndLockPanel.tsx` | 155 | 5.9 KB | `ui` |
| 89 | `src/features/settings/components/payouts/PayoutWithdrawModal.tsx` | 155 | 5.8 KB | `ui` |
| 90 | `src/features/newsletter/components/NewsletterBroadcastModal.tsx` | 155 | 5.4 KB | `ui` |
| 91 | `src/shared/i18n/dictionaries/ar.admin-fin.ts` | 154 | 20.0 KB | `i18n-dict` |
| 92 | `src/shared/i18n/dictionaries/fr.admin-fin.ts` | 154 | 13.7 KB | `i18n-dict` |
| 93 | `src/shared/i18n/dictionaries/en.admin-fin.ts` | 154 | 13.5 KB | `i18n-dict` |
| 94 | `src/features/links/utils/platform-detector.utils.ts` | 154 | 6.0 KB | `utils` |
| 95 | `src/features/settings/components/security/SecurityTwoFactorCard.tsx` | 154 | 5.4 KB | `ui` |
| 96 | `src/shared/server/currency-preference.server.ts` | 153 | 5.0 KB | `server` |
| 97 | `src/shared/ui/phone/PhoneProfileHeader.tsx` | 153 | 4.8 KB | `ui` |
| 98 | `src/features/appearance/hooks/useAppearanceAutosave.ts` | 152 | 7.5 KB | `hooks` |
| 99 | `src/features/settings/components/security/TwoFactorModal.tsx` | 152 | 5.9 KB | `ui` |
| 100 | `src/features/appearance/components/AvatarUploadField.tsx` | 152 | 5.7 KB | `ui` |
| 101 | `src/shared/server/currency-sync.server.ts` | 152 | 4.6 KB | `server` |
| 102 | `src/features/subscriptions/hooks/useSubscriptionCheckout.ts` | 152 | 4.5 KB | `hooks` |
| 103 | `src/features/settings/components/subscription/InvoicePrintModal.tsx` | 151 | 6.2 KB | `ui` |
| 104 | `src/features/links/components/DashboardHeader.tsx` | 151 | 6.0 KB | `ui` |
| 105 | `src/features/admin/server/admin-users.service.ts` | 151 | 5.3 KB | `server` |
| 106 | `src/features/orders/server/buyer-library.service.ts` | 151 | 4.9 KB | `server` |

## 6. أكبر 15 ملفاً في `src/` من حيث الحجم بالبايت

| # | الملف | الحجم | الأسطر | الفئة |
|---:|---|---:|---:|---|
| 1 | `src/shared/i18n/dictionaries/ar.admin-fin.ts` | 20.0 KB (20,477 B) | 154 | `i18n-dict` |
| 2 | `src/shared/i18n/dictionaries/ar.settings.ts` | 15.3 KB (15,617 B) | 214 | `i18n-dict` |
| 3 | `src/shared/i18n/dictionaries/ar.admin.ts` | 13.9 KB (14,250 B) | 247 | `i18n-dict` |
| 4 | `src/shared/i18n/dictionaries/ar.settings-store.ts` | 13.9 KB (14,201 B) | 201 | `i18n-dict` |
| 5 | `src/shared/i18n/dictionaries/fr.admin-fin.ts` | 13.7 KB (14,076 B) | 154 | `i18n-dict` |
| 6 | `src/shared/i18n/dictionaries/en.admin-fin.ts` | 13.5 KB (13,817 B) | 154 | `i18n-dict` |
| 7 | `src/shared/i18n/dictionaries/ar.extra.ts` | 13.3 KB (13,605 B) | 188 | `i18n-dict` |
| 8 | `src/shared/i18n/dictionaries/ar.nfc.ts` | 12.6 KB (12,870 B) | 215 | `i18n-dict` |
| 9 | `src/shared/i18n/dictionaries/ar.dashboard.ts` | 12.3 KB (12,595 B) | 221 | `i18n-dict` |
| 10 | `src/shared/i18n/dictionaries/ar.appearance.ts` | 12.1 KB (12,423 B) | 229 | `i18n-dict` |
| 11 | `src/shared/i18n/utils/public-api-i18n.ts` | 12.1 KB (12,411 B) | 198 | `i18n-util` |
| 12 | `src/shared/i18n/dictionaries/ar.admin-ops.ts` | 12.0 KB (12,288 B) | 223 | `i18n-dict` |
| 13 | `src/shared/i18n/dictionaries/fr.settings.ts` | 11.2 KB (11,513 B) | 214 | `i18n-dict` |
| 14 | `src/shared/i18n/dictionaries/en.settings.ts` | 10.9 KB (11,157 B) | 214 | `i18n-dict` |
| 15 | `src/shared/i18n/dictionaries/fr.settings-store.ts` | 10.7 KB (10,973 B) | 201 | `i18n-dict` |

## 7. الدوال التي تتجاوز معيار `< 40` سطراً داخل الملفات غير البيانية `>= 180` سطراً (`39` دالة عبر AST)

| # | الأسطر | الملف والسطر | الدالة / المكوّن | الفئة |
|---:|---:|---|---|---|
| 1 | **178** | `src/features/nfc-card/components/BarcodeAndQrPanel.tsx:21` | `BarcodeAndQrPanel()` | `ui` |
| 2 | **150** | `src/features/subscriptions/server/subscription-checkout-exec.helper.ts:31` | `executeSubscriptionCheckout()` | `server` |
| 3 | **149** | `src/shared/currency/UserCurrencyProvider.tsx:34` | `UserCurrencyProvider()` | `ui` |
| 4 | **147** | `src/features/products/server/checkout-fulfillment.service.ts:40` | `runPaidOrderSideEffects()` | `server` |
| 5 | **140** | `src/features/links/server/links-mutation.service.ts:20` | `updateLinkById()` | `server` |
| 6 | **137** | `src/features/bio/server/profile.service.ts:11` | `getPublicProfileData()` | `server` |
| 7 | **130** | `src/features/subscriptions/components/CheckoutPageClient.tsx:15` | `CheckoutContent()` | `ui` |
| 8 | **109** | `src/features/settings/server/payouts.service.ts:55` | `requestPayout()` | `server` |
| 9 | **108** | `src/features/payments/server/psp-refund.service.ts:87` | `refundLivePspPayment()` | `server` |
| 10 | **98** | `src/features/products/server/order-bump.service.ts:95` | `capturePendingChildBumpsTx()` | `server` |
| 11 | **91** | `src/features/appointments/server/booking-notifications.service.ts:94` | `dispatchBookingSideEffects()` | `server` |
| 12 | **89** | `src/features/newsletter/server/email-drip.service.ts:51` | `processPendingDripSequences()` | `server` |
| 13 | **88** | `src/features/orders/server/order-capture-tx.helper.ts:110` | `finalizeCapturedOrderFulfillment()` | `server` |
| 14 | **84** | `src/features/orders/server/order-capture-tx.helper.ts:24` | `executeDigitalOrderCaptureTx()` | `server` |
| 15 | **83** | `src/features/links/server/links-route.helper.ts:49` | `validateCreateLinkBody()` | `server` |
| 16 | **80** | `src/features/appointments/server/booking-portal.helper.ts:78` | `executeBookingPortalMutation()` | `server` |
| 17 | **80** | `src/features/nfc-card/utils/nfc-layout-solver.utils.ts:69` | `solveCr80FrontLayout()` | `utils` |
| 18 | **78** | `src/features/courses/server/course-enrollment.service.ts:62` | `verifyAndLoadCoursePortal()` | `server` |
| 19 | **75** | `src/features/products/server/creator-coupon.service.ts:21` | `validateCreatorCoupon()` | `server` |
| 20 | **74** | `src/features/products/server/creator-coupon.service.ts:104` | `createCreatorCoupon()` | `server` |
| 21 | **73** | `src/shared/i18n/utils/public-html-locale.ts:109` | `getPublicHtmlCopy()` | `i18n-util` |
| 22 | **73** | `src/shared/utils/url-sanitizer.ts:22` | `sanitizeUrl()` | `utils` |
| 23 | **65** | `src/features/auth/server/edge-middleware.helper.ts:130` | `getEdgeSessionAuthOverlay()` | `server` |
| 24 | **64** | `src/features/appointments/server/booking-portal.helper.ts:12` | `getBookingPortalDetails()` | `server` |
| 25 | **61** | `src/features/nfc-card/utils/nfc-surface-style.utils.ts:105` | `resolveFaceTokens()` | `utils` |
| 26 | **61** | `src/features/settings/server/payouts.service.ts:97` | `execute()` | `server` |
| 27 | **56** | `src/features/links/server/links-route.helper.ts:133` | `prepareBatchLinkOps()` | `server` |
| 28 | **52** | `src/features/courses/server/course-enrollment.service.ts:9` | `provisionCourseEnrollment()` | `server` |
| 29 | **52** | `src/shared/lib/rate-limiter.ts:111` | `checkRateLimitAsync()` | `shared-lib` |
| 30 | **49** | `src/features/dashboard/hooks/dashboard-plan.helper.ts:132` | `mapSubscriptionToDashboardPlan()` | `hooks` |
| 31 | **47** | `src/shared/i18n/utils/public-html-locale.ts:61` | `getErrorBoundaryCopy()` | `i18n-util` |
| 32 | **44** | `src/features/appointments/server/booking-notifications.service.ts:28` | `enqueueBookingWebhookTx()` | `server` |
| 33 | **44** | `src/features/newsletter/server/email-drip.service.ts:142` | `processAllCreatorsAbandonedRecovery()` | `server` |
| 34 | **43** | `src/features/courses/server/course-enrollment.service.ts:141` | `toggleLessonCompletion()` | `server` |
| 35 | **42** | `src/features/nfc-card/utils/nfc-layout-solver.utils.ts:151` | `solveCr80BackLayout()` | `utils` |
| 36 | **42** | `src/features/webhooks/server/webhook-outbox.service.ts:111` | `processSingleDelivery()` | `server` |
| 37 | **42** | `src/shared/server/currency-catalog.server.ts:61` | `resolveDefaultCatalog()` | `server` |
| 38 | **40** | `src/features/subscriptions/components/CheckoutPageClient.tsx:146` | `CheckoutPageClient()` | `ui` |
| 39 | **40** | `src/features/webhooks/server/webhook-outbox.service.ts:22` | `enqueueWebhookEvent()` | `server` |

## 8. الملفات الكبيرة خارج `src/`

### أ. قاعدة البيانات والبذور (`prisma/` — `> 150` سطراً: `7` ملفات)

| # | الملف | الأسطر | الحجم | ملاحظة |
|---:|---|---:|---:|---|
| 1 | `prisma/migrations/0001_init/migration.sql` | 1,652 | 57.8 KB | ترحيل تاريخي — لا يُعدّل |
| 2 | `prisma/schema.prisma` | 1,355 | 48.5 KB | يمكن تفعيل `prismaSchemaFolder` مستقبلاً |
| 3 | `prisma/seed-financials.ts` | 238 | 8.0 KB | سكربت بذور |
| 4 | `prisma/data/financials-gateways-currencies.ts` | 218 | 5.1 KB | ملف بيانات بذور |
| 5 | `prisma/seed-fathi.ts` | 216 | 8.5 KB | سكربت بذور |
| 6 | `prisma/data/financials-plans.ts` | 155 | 5.1 KB | ملف بيانات بذور |
| 7 | `prisma/data/creators-part1.ts` | 151 | 6.4 KB | ملف بيانات بذور |

### ب. جميع ملفات الاختبارات `> 250` سطراً (`49` ملفاً — قائمة كاملة)

| # | الملف | الأسطر | الحجم |
|---:|---|---:|---:|
| 1 | `tests/unit/fix-wave-c1-bookings-gcal.test.ts` | 812 | 30.1 KB |
| 2 | `tests/integration/payment-webhooks.test.ts` | 776 | 25.0 KB |
| 3 | `tests/unit/fix-wave-b-commerce-balance.test.ts` | 686 | 28.9 KB |
| 4 | `tests/unit/auth-stepup-and-honest-ux.test.tsx` | 643 | 22.3 KB |
| 5 | `tests/unit/audit-v6-financial-p0-refunds-and-ledger.test.ts` | 615 | 22.0 KB |
| 6 | `tests/unit/audit-v6-subscriptions-quotas-and-ledger.test.ts` | 597 | 22.0 KB |
| 7 | `tests/unit/admin-financials-client.test.ts` | 573 | 20.3 KB |
| 8 | `tests/unit/admin-financials-ui.test.tsx` | 567 | 19.7 KB |
| 9 | `tests/unit/payout-nfc-analytics-hardening.test.ts` | 559 | 21.5 KB |
| 10 | `tests/unit/admin-financials-tabs.test.tsx` | 554 | 17.9 KB |
| 11 | `tests/unit/audit-v6-locale-propagation-and-security.test.ts` | 536 | 22.2 KB |
| 12 | `tests/unit/public-portals-and-bio-i18n.test.tsx` | 502 | 19.0 KB |
| 13 | `tests/unit/fix-wave-c2-subs-cron-analytics.test.ts` | 486 | 22.1 KB |
| 14 | `tests/unit/admin-financials-routes.test.ts` | 481 | 16.3 KB |
| 15 | `tests/unit/admin-server-search-and-i18n.test.tsx` | 474 | 17.0 KB |
| 16 | `tests/unit/phase36-login-auth.test.ts` | 472 | 16.7 KB |
| 17 | `tests/unit/admin-links-service.test.ts` | 463 | 16.6 KB |
| 18 | `tests/unit/phone-mockup-reflection.test.tsx` | 462 | 14.7 KB |
| 19 | `tests/integration/link-tracking.test.ts` | 457 | 15.0 KB |
| 20 | `tests/unit/api-csrf-and-rate-limit-coverage.test.ts` | 421 | 18.7 KB |
| 21 | `tests/unit/admin-financials-plans-quotas.test.ts` | 381 | 11.8 KB |
| 22 | `tests/unit/dashboard-features-i18n.test.tsx` | 380 | 15.6 KB |
| 23 | `tests/unit/admin-sidebar-hook.test.ts` | 373 | 10.8 KB |
| 24 | `tests/unit/admin-sidebar-responsive.test.tsx` | 348 | 13.2 KB |
| 25 | `tests/integration/phase30-nfc-studio.test.ts` | 336 | 12.0 KB |
| 26 | `tests/unit/session-guard-and-auth.test.tsx` | 318 | 10.3 KB |
| 27 | `tests/unit/phase35-login-auth.test.ts` | 316 | 11.0 KB |
| 28 | `tests/unit/admin-sidebar-pull-handle.test.tsx` | 308 | 10.0 KB |
| 29 | `tests/unit/fix-wave-a-security.test.ts` | 301 | 11.8 KB |
| 30 | `tests/unit/admin-financials-currencies-coupons.test.ts` | 294 | 9.0 KB |
| 31 | `tests/unit/phase33-login-auth.test.ts` | 294 | 10.2 KB |
| 32 | `tests/unit/admin-financials-overview-gateways.test.ts` | 286 | 9.7 KB |
| 33 | `tests/unit/bio-appearance-sync.test.tsx` | 285 | 9.0 KB |
| 34 | `tests/unit/affiliate-engine.test.ts` | 275 | 8.4 KB |
| 35 | `tests/unit/cron-dedup-and-broadcast.test.ts` | 275 | 11.4 KB |
| 36 | `tests/unit/phase31-login-auth.test.ts` | 273 | 9.2 KB |
| 37 | `tests/unit/global-currency-propagation.test.tsx` | 268 | 9.2 KB |
| 38 | `tests/unit/phase22-hardening.test.ts` | 267 | 10.9 KB |
| 39 | `tests/unit/subscription-checkout-and-header-badge.test.tsx` | 267 | 9.6 KB |
| 40 | `tests/unit/audit-v6-full-i18n-api-validators-meta.test.tsx` | 266 | 11.1 KB |
| 41 | `tests/unit/p0-security-remediation.test.ts` | 266 | 12.2 KB |
| 42 | `tests/integration/appearance-api.test.ts` | 265 | 10.3 KB |
| 43 | `tests/unit/creator-studio-links.test.tsx` | 264 | 7.6 KB |
| 44 | `tests/unit/phase21-hardening.test.ts` | 264 | 11.4 KB |
| 45 | `tests/unit/nfc-refund-and-late-capture.test.ts` | 263 | 9.0 KB |
| 46 | `tests/unit/currencies-and-exchange-rates.test.ts` | 261 | 8.3 KB |
| 47 | `tests/unit/appearance.test.ts` | 260 | 9.6 KB |
| 48 | `tests/unit/phase32-login-auth-remediation.test.ts` | 255 | 9.4 KB |
| 49 | `tests/unit/phase34-login-auth.test.ts` | 251 | 9.1 KB |

### ج. السكربتات (`scripts/` — جميع الملفات: `5`)

| # | الملف | الأسطر | الحجم |
|---:|---|---:|---:|
| 1 | `scripts/stress-test.ts` | 163 | 5.4 KB |
| 2 | `scripts/lib/launch-readiness.mjs` | 143 | 4.1 KB |
| 3 | `scripts/check-db-readiness.mjs` | 98 | 3.2 KB |
| 4 | `scripts/check-migration-parity.sh` | 58 | 2.0 KB |
| 5 | `scripts/check-launch-readiness.mjs` | 10 | 0.3 KB |

### د. الأصول الثابتة الكبيرة (`public/` — `>= 50 KB`: `1` ملف)

| # | الملف | الحجم | ملاحظة |
|---:|---|---:|---|
| 1 | `public/anlinks-brand-showcase.png` | 125.9 KB (128,883 B) | PNG حقيقي `512x512` محسّن لـ `manifest.ts` (تم توفير 1.17 MB) |

### هـ. ملفات التوثيق `>= 250` سطراً (`docs/` — `22` ملفاً)

| # | الملف | الأسطر | الحجم |
|---:|---|---:|---:|
| 1 | `docs/superpowers/plans/2026-12-18-market-entry-remediation.md` | 535 | 33.0 KB |
| 2 | `docs/designs/payment-gateways-and-subscriptions.md` | 489 | 44.0 KB |
| 3 | `docs/superpowers/plans/2026-11-14-egm-landing-stitch-9-parity-plan.md` | 482 | 32.8 KB |
| 4 | `docs/reports/2026-12-25-large-files-report-ar.md` | 464 | 36.3 KB |
| 5 | `docs/superpowers/plans/2026-11-12-bio-links-platform.md` | 427 | 19.1 KB |
| 6 | `docs/superpowers/plans/2026-11-14-egm-dark-and-light-mode-plan.md` | 413 | 15.6 KB |
| 7 | `docs/superpowers/plans/2026-11-14-real-auth-sessions-purge-mock-plan.md` | 378 | 19.9 KB |
| 8 | `docs/superpowers/plans/2026-11-14-egm-pixel-perfect-stitch-fidelity.md` | 376 | 20.2 KB |
| 9 | `docs/designs/links-and-platforms-manager.md` | 360 | 22.6 KB |
| 10 | `docs/designs/egm-multi-currency-system-plan.md` | 334 | 44.1 KB |
| 11 | `docs/superpowers/plans/2026-11-13-stitch-arabic-bio-link-platform.md` | 325 | 16.7 KB |
| 12 | `docs/superpowers/plans/2026-12-05-p0-p1-post-audit-payments-security-data.md` | 312 | 27.0 KB |
| 13 | `docs/designs/subscription-plans-and-user-subscriptions.md` | 299 | 51.5 KB |
| 14 | `docs/designs/appearance-studio-full-parity-design.md` | 285 | 32.9 KB |
| 15 | `docs/designs/appearance-and-identity-customizer.md` | 282 | 20.4 KB |
| 16 | `docs/superpowers/plans/2026-12-07-audit-v6-p0-p1-p2-closure.md` | 280 | 27.9 KB |
| 17 | `docs/superpowers/plans/2026-12-07-audit-v5-p0-p1-p2-hardening-and-parity.md` | 278 | 25.0 KB |
| 18 | `docs/VERCEL_DEPLOYMENT.md` | 273 | 16.1 KB |
| 19 | `docs/superpowers/plans/2026-12-03-p0-build-auth-security-remediation.md` | 273 | 18.4 KB |
| 20 | `docs/designs/feature-modular-refactoring.md` | 261 | 25.8 KB |
| 21 | `docs/superpowers/plans/2026-12-08-audit-v7-p1-p2-closure.md` | 260 | 20.6 KB |
| 22 | `docs/designs/account-security-subscription-settings.md` | 253 | 16.2 KB |

---

## 9. سجل إنجاز الموجات (Waves 1–4 مكتملة 100% ✅)

| الموجة | النطاق | الملفات المقسمة | نتيجة التحقق |
|---|---|---:|---|
| **الموجة 1** | `appointments` + `nfc-card` | 10 ملفات → 24 | `eslint`: 0 أخطاء · `17/17` اختباراً (`95/95`) |
| **الموجة 2** | النواة المالية والصلاحيات المشتركة | 7 ملفات → 15 | `eslint`: 0 أخطاء · `20/20` اختباراً (`111/111`) |
| **الموجة 3** | واجهات `appearance`/`bio`/`settings` + `auth`/`courses`/`ai`/`domains`/`storage` | 11 ملفاً → 22 | `eslint`: 0 أخطاء · `19/19` اختباراً (`123/123`) |
| **الموجة 4** | أدوات `i18n` + المخططات والأنواع + `admin-financials-service.test.ts` + أصل `public/` | 9 ملفات `src` → 22 + اختبار `1,610` سطر → 6 + توفير `1.17 MB` | `eslint`: 0 أخطاء · `14/14` اختباراً (`98/98`) |
