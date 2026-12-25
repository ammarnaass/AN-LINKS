# تقرير تدقيق الميزات وفق feature-modular-structure

**التاريخ:** 2026-12-25  
**النطاق:** جميع الميزات في `src/features/` (26 ميزة) + `src/shared/` + `src/app/`  
**المعيار:** `feature-modular-structure`

## 1. الملخص التنفيذي

| الفحص | النتيجة | الحالة |
|---|---|---|
| عدد الميزات | 26 ميزة | ✅ |
| ميزات تملك ملف دخول `index.ts` | 26 / 26 | ✅ |
| ملفات تتجاوز 250 سطر | 0 | ✅ |
| ملفات بين 150 و 250 سطر | 218 | ⚠️ تحتاج تقسيم |
| دوال تتجاوز 40 سطر (تقديري) | 661 | ⚠️ تحتاج تقسيم |
| دورات استيراد (Circular imports) | 0 | ✅ |
| تسريب طبقات (UI → DB/Server) | 0 | ✅ |
| مسارات API تستورد Prisma مباشرة | 0 | ✅ |
| استيراد من داخل ميزة أخرى (غير entry) | 1 (`middleware.ts` → `auth/edge`) | ⚠️ استثناء موثّق |
| أسماء ملفات غامضة (`misc`/`temp`/`utils2`) | 0 | ✅ |
| تسمية المجلدات | kebab-case متسقة | ✅ |

## 2. نقاط القوة

- **بنية موحّدة:** كل ميزة تتبع نفس التقسيم (`components/`, `hooks/`, `services/`, `server/`, `types/`, `utils/`, `validators/`, `constants/`) مع `index.ts` عام و`server.ts` للاستخدام من السيرفر.
- **فصل الطبقات سليم:** لا توجد مكوّنات واجهة تستورد `prisma` أو خدمات السيرفر مباشرة، ولا خدمات سيرفر تستورد مكوّنات UI.
- **مسارات API نظيفة:** جميع مسارات `src/app/api` تفوّض المنطق إلى خدمات الميزات (0 استيراد مباشر لـ `@/shared/db`).
- **لا دورات استيراد:** فحص الرسم البياني للاستيرادات لم يجد أي دورة.
- **الاستيراد عبر نقاط الدخول:** جميع استيرادات الميزات الأخرى تمر عبر `@/features/<name>` أو `@/features/<name>/server`.
- **لا ملفات تتجاوز 250 سطراً:** المشكلة الأساسية هي تعدد المسؤوليات داخل الملفات وطول الدوال، وليست تجاوز الحد الأقصى.

## 3. المخالفات والملاحظات

### 3.1 حجم الملفات (الأولوية العليا)

- **218 ملفاً** تتجاوز 150 سطراً (39,984 سطراً إجمالاً).
- **66 ملفاً** بين 200–250 سطراً، و**37 ملفاً** مصنّفة P1 (منطق أعمال/واجهة > 200 سطر).
- التوزيع: خدمات/سيرفر 75 ملفاً (13,766 سطر)، مكوّنات UI 56 (9,572)، قواميس ترجمة 42 (8,292 — بيانات بطبيعتها).
- أعلى الميزات تأثراً: `admin` (31 ملفاً)، `nfc-card` (19)، `appointments` (12)، `settings` (11)، `bio` (10).

### 3.2 طول الدوال

- **661 دالة** تتجاوز 40 سطراً داخل `src/features/` (قياس تقديري بعدّ الأقواس).
- أبرزها: `AdminNfcProductShippingEditor` (185 سطراً)، `PayoutWithdrawModal` (184)، `NfcMediaUploadBox` (184)، `BioMainFrame` (183)، `BarcodeAndQrPanel` (178)، `NfcOrderStepReview` (177)، `ThemeCustomizer` (176)، `NfcOrderTrackingRow` (174)، `useSubscriptionCheckout` (173).

### 3.3 استثناء نقطة الدخول

- `src/middleware.ts` يستورد `executeEdgeMiddleware` من `@/features/auth/edge` مباشرة، وليس عبر `index.ts`.
- التوصية: توثيق `edge.ts` كنقطة دخول عامة للـ Edge Runtime (أو تصديره من `index.ts` إن كان آمناً للعميل).

### 3.4 ملفات دخول رقيقة

- `domains/index.ts` فارغ (`export {};`)، و`products/index.ts` و`ai/index.ts` و`webhooks/index.ts` تصدّر الأنواع فقط، و`integrations/index.ts` يصدّر الثوابت فقط.
- هذا ليس مخالفة مباشرة، لكنه يعني أن المستهلكين يعتمدون على `@/features/<name>/server` كنقطة دخول فعلية. يُنصح بتوحيد وتوثيق نقطتي الدخول (`index.ts` للعميل، `server.ts` للسيرفر).

### 3.5 ازدواج `server.ts` و `server/index.ts`

- 15 ميزة تملك الملفين معاً؛ `server.ts` يعيد التصدير من `./server/index` (وبعضها يضيف ملفات إضافية).
- التوصية: توحيد النمط (إبقاء `server.ts` كنقطة الدخول الوحيدة للسيرفر) أو توثيق النمط الحالي بوضوح.

### 3.6 الاقتران بين الميزات

- توجد استيرادات كثيرة بين الميزات عبر نقاط الدخول (مسموح وفق القاعدة)، لكن بعض الميزات تعتمد على 5–8 ميزات أخرى:
  - `products` → `bio`, `payments`, `courses`, `scarcity`, `affiliate`, `crm`, `webhooks`, `notifications`
  - `orders` → `products`, `payments`, `bio`, `settings`, `courses`, `appointments`, `affiliate`
  - `appointments` → `payments`, `affiliate`, `notifications`, `crm`, `webhooks`
- التوصية: مراقبة الاقتران؛ أي منطق تجاري مشترك بين 3+ ميزات يُنقل إلى `src/shared/`.

### 3.7 الاختبارات

- الاختبارات موجودة في `tests/unit` و`tests/integration` (بنية مسطّحة) وليست بجانب الميزات — هذا يخالف التخطيط العام لكنه اتفاقية المشروع الحالية.
- كل الميزات مغطاة باختبارات على الأقل (من 2 ملفات لـ `integrations` إلى 63 لـ `admin`).

### 3.8 التسمية

- لاحقة `.helper.ts` مستخدمة على نطاق واسع (114 ملفاً) وهي اتفاقية المشروع لمنطق مساعد أحادي المسؤولية، وليست أسماء غامضة مثل `helpers`/`misc`/`temp`.
- لا توجد أسماء ملفات غامضة. جميع المجلدات kebab-case، والمكوّنات PascalCase، والملفات الأخرى kebab-case.

## 4. جدول الميزات

| الميزة | الملفات | >150 سطر | الأكبر | إجمالي الأسطر | أكبر 3 ملفات |
|---|---:|---:|---:|---:|---|
| `admin` | 220 | 31 | 231 | 19,358 | `financial.types.ts` (231), `currencies.service.ts` (225), `admin-analytics-metrics.helper.ts` (215) |
| `nfc-card` | 110 | 19 | 220 | 10,402 | `nfc-pricing.service.ts` (220), `nfc-card.service.ts` (220), `NfcMediaUploadBox.tsx` (214) |
| `appointments` | 61 | 12 | 241 | 6,616 | `public-booking.service.ts` (241), `slot-reservation.helper.ts` (213), `google-calendar.service.ts` (211) |
| `settings` | 103 | 11 | 206 | 9,196 | `instant-payout.service.ts` (206), `PayoutWithdrawModal.tsx` (205), `profile.service.ts` (201) |
| `bio` | 78 | 10 | 217 | 6,598 | `BioMainFrame.tsx` (217), `profile.service.ts` (184), `BioProductCheckoutForm.tsx` (177) |
| `appearance` | 54 | 8 | 218 | 4,419 | `ThemeCustomizer.tsx` (218), `HeaderBannerControls.tsx` (172), `profile-validation.helper.ts` (169) |
| `landing` | 77 | 7 | 175 | 4,808 | `landing-pricing-tiers.ts` (175), `LandingMobileDrawer.tsx` (174), `PricingCard.tsx` (165) |
| `links` | 47 | 7 | 198 | 3,978 | `links-route.helper.ts` (198), `links-mutation.service.ts` (185), `link-validation.helper.ts` (164) |
| `auth` | 66 | 6 | 204 | 5,572 | `session.service.ts` (204), `oauth-provision.service.ts` (204), `edge-middleware.helper.ts` (194) |
| `products` | 30 | 6 | 192 | 2,903 | `order-bump.service.ts` (192), `checkout-fulfillment.service.ts` (186), `creator-coupon.service.ts` (185) |
| `subscriptions` | 32 | 5 | 221 | 2,536 | `useSubscriptionCheckout.ts` (221), `active-subscription.helper.ts` (212), `CheckoutPageClient.tsx` (185) |
| `newsletter` | 27 | 4 | 185 | 2,403 | `email-drip.service.ts` (185), `broadcast-dispatch.helper.ts` (169), `NewsletterBioCardCustomizer.tsx` (162) |
| `orders` | 28 | 4 | 197 | 2,361 | `order-capture-tx.helper.ts` (197), `checkout-claim.service.ts` (177), `order-refund.service.ts` (156) |
| `payments` | 14 | 3 | 216 | 1,399 | `nfc-capture.helper.ts` (216), `psp-refund.service.ts` (194), `psp-adapters.service.ts` (160) |
| `affiliate` | 17 | 2 | 208 | 1,258 | `affiliate.service.ts` (208), `creator-affiliate.service.ts` (167) |
| `ai` | 12 | 2 | 200 | 1,011 | `ai-copilot-exec.service.ts` (200), `ai-bio-agent.service.ts` (166) |
| `courses` | 27 | 2 | 210 | 2,334 | `course-curriculum.service.ts` (210), `course-enrollment.service.ts` (183) |
| `dashboard` | 21 | 2 | 180 | 1,576 | `dashboard-plan.helper.ts` (180), `DashboardPlanPopover.tsx` (167) |
| `webhooks` | 9 | 2 | 192 | 728 | `webhook-outbox.service.ts` (192), `ssrf-fetch.service.ts` (156) |
| `analytics` | 24 | 1 | 167 | 2,051 | `analytics-breakdown-math.helper.ts` (167) |
| `crm` | 11 | 1 | 157 | 676 | `audience-crm.service.ts` (157) |
| `domains` | 6 | 1 | 200 | 390 | `dns-verification.service.ts` (200) |
| `notifications` | 19 | 1 | 159 | 1,304 | `web-push.service.ts` (159) |
| `scarcity` | 8 | 1 | 178 | 415 | `geo-pricing.utils.ts` (178) |
| `integrations` | 2 | 0 | 53 | 54 | — |
| `social-commerce` | 13 | 0 | 136 | 810 | — |

## 5. خطة العمل المقترحة

1. **P1 — تقسيم ملفات منطق الأعمال (> 200 سطر):** ابدأ بـ `admin`, `nfc-card`, `appointments`, `settings`, `bio`.
2. **P1 — تقسيم الدوال الطويلة (> 40 سطر):** استخرج المنطق إلى hooks/helpers فرعية، خاصة في المكوّنات الكبيرة.
3. **P2 — توحيد نقاط الدخول:** توثيق `auth/edge.ts` وتوحيد نمط `server.ts` مقابل `server/index.ts`.
4. **P2 — تقليل الاقتران:** نقل المنطق التجاري المشترك بين الميزات إلى `src/shared/`.
5. **P3 — قواميس الترجمة والأنواع:** تُترك كملفات بيانات إلا عند صعوبة الصيانة.
6. **التحقق بعد كل تغيير:** `npx tsc --noEmit` + `npx eslint` + اختبارات الوحدة ذات الصلة، مع إبقاء الملف الأصلي barrel لإعادة التصدير.

## 6. الخلاصة

المشروع **ملتزم بدرجة عالية** بقواعد `feature-modular-structure` من حيث البنية، فصل الطبقات، نقاط الدخول، وعدم وجود دورات استيراد. الفجوة الأساسية هي **حجم الملفات والدوال** (218 ملفاً > 150 سطراً و661 دالة > 40 سطراً)، وتُعالج تدريجياً حسب الأولويات أعلاه.
