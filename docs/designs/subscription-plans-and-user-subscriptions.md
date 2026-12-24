# خطط وباقات اشتراكات المنصة وإدارة اشتراكات المستخدمين (Free, Pro, Business)

*   **Author:** Ammar
*   **Status:** Approved
*   **Date:** 2026-12-24

--------------------------------------------------------------------------------

## Overview

يحدّد هذا التصميم البنية الكاملة لتوحيد كتالوج باقات المنصة في **AN LINKS** حول الباقات الرسمية الثلاث (**Free**، **Pro**، **Business**)، وجعل قاعدة البيانات مصدر الحقيقة الوحيد للأسعار الشهرية والسنوية والمميزات والصلاحيات، مع إنشاء منظومة متكاملة لإدارة اشتراكات المستخدمين (`UserSubscription`) من قِبل المشغّل والمدير في لوحة التحكم.

يركّز التصميم على ربط التعديلات الإدارية للباقات مباشرة بواجهات التسعير والدفع والتحقق من الصلاحيات (`PlanQuota`) بالعملة الرسمية الفعالة (`USD` كأساس تحويل في `CurrencyConfig`)، مع تمكين المدير من إسناد الباقات للمستخدمين يدوياً (مثل حسابات `جلال قشطي` و`مكتبة السفير` و`مكتبة الأفق`) أو ترقيتها وتمديدها وإلغائها مع حماية كاملة ضد تداخل بوابات الدفع وتلوث الفواتير.

## The Problem

يعاني نظام الباقات والاشتراكات الحالي من أربعة إشكالات مترابطة:

1. **تعارض الباقات والبيانات الثابتة:** لا يزال جدول `SubscriptionPlan` وملفات البذر (`SUBSCRIPTION_PLANS_SEED`, `PRICING_PLANS`, `PricingComparisonTable`) يعتمدون 4 باقات قديمة (`free`, `creator`, `pro`, `agency`) مع سجل اختباري متروك (`test-custom-domain-pro`)، بينما تروّج نصوص الإدارة للباقات الثلاث (`Free, Pro, Business`). كما أن `src/app/pricing/page.tsx` يتجاوز البيانات المخزنة في قاعدة البيانات لصالح `PRICING_PLANS` الثابت، وتفتقر الباقات لحقول اللغة الإنجليزية (`descriptionEn`, `badgeEn`) والمميزات المعروضة (`featuresJson`).
2. **ثغرة التسعير الصفري وعزل العملات:** مصفوفة التسعير `PlanPricingMatrix.tsx` تقيّد الإدارة بـ 4 عملات فقط وتُدرج العملات غير المحررة بقيمة `0.00` مع `isActive: true` في قاعدة البيانات، ما يعطل التحويل التلقائي من `USD` وقد يسمح بتفعيل باقة مدفوعة مجاناً عند اختيار عملة ذات سعر صفري أثناء الدفع. كما يظل `CURRENCIES_SEED` يضع `SAR` كعملة أساسية خلافاً للوضع الفعلي في قاعدة البيانات (`USD`).
3. **انعدام إدارة اشتراكات المستخدمين:** لا توجد أي واجهة أو نقاط API لكي يستعرض المدير اشتراكات المستخدمين، أو يمنح مستخدماً باقة يدوياً دون بوابة دفع (`ADMIN_GRANT`)، أو يوثّق دفعة خارجية بفاتورة (`MANUAL_ADMIN`)، أو يمدد الصلاحية أو يلغي الاشتراك. إضافةً إلى أن `UserSubscription` لا يميز مصدر التفعيل (`GATEWAY` مقابل `ADMIN_GRANT`)، ويمكن أن تؤدي webhooks بوابات الدفع المتأخرة أو الاستردادات القديمة أو تعيين `slug = "free"` بحالة `ACTIVE` إلى تخريب الصلاحيات أو حسابات الإيرادات الشهرية (MRR).
4. **تناقض الحصص والكاش:** تتفاوت شروط الروابط غير المحدودة (`<= 0` مقابل `999` مقابل `9999`) واشتراطات الحالة (`ACTIVE` فقط مقابل `ACTIVE | TRIAL`) بين خدمات الإدارة والدفع، كما أن `clearCachedDashboardPlan` في واجهة لوحة المستخدم لا يحذف `localStorage` فتبقى شارة وحدود الباقة قديمة بعد تدخل المدير.

## Goals

*   **توحيد الكتالوج إلى 3 باقات نشطة فقط (`free`, `pro`, `business`):** تنظيف `test-custom-domain-pro`، تحديث كوبون `LAUNCH50`، أرشفة أو ترحيل `creator`/`agency` بأمان، وضبط القوائم والخرائط الاحتياطية (`FALLBACK_MONTHLY_USD`, `DAILY_AI_LIMITS`, `PRICING_PLANS`, `PricingComparisonTable`) والترجمات (`ar`, `en`, `fr`).
*   **إدارة كاملة للأسعار الشهرية والسنوية والمميزات من لوحة الإدارة:** جعل `SubscriptionPlan` و`PlanQuota` و`PlanPrice` مصدر الحقيقة الوحيد للعرض والتسعير عبر وسم كاش `"subscription-plans"` (`revalidateTag`)، ودعم جميع عملات `CurrencyConfig` بنظام المرجع الرسمي `USD` + التحويل التلقائي + التثبيت الاختياري، ومنع حفظ أسعار صفرية للباقات المدفوعة.
*   **منظومة متكاملة لإدارة اشتراكات المستخدمين:** توفير تبويب مخصص للمشتركين مع نافذة إدارة مشتركة من جدول المستخدمين تتيح البحث والتصفية، المنح الإداري المجاني (`ADMIN_GRANT` مسجل في `FinancialAuditLog` فقط دون فواتير صفرية)، تسجيل الدفعات الخارجية بفاتورة (`MANUAL_ADMIN`)، التمديد، جدولة الإلغاء (`cancelAtPeriodEnd`)، والإلغاء أو الرجوع الفوري إلى `free`.
*   **سلامة التنفيذ والحماية والتزامن الفوري:** عزل المنح الإداري عن webhooks بوابات الدفع، منع معاملة الباقة `free` كاشتراك مدفوع، تحديث حالة دور المستخدم (`USER` ↔ `PRO` دون مساس `ADMIN`) في `PostgreSQL` وطبقة الحافة `Redis` دون طرد المستخدم، وتحديث كاش المتصفح (`localStorage`) فوراً.

## Non-Goals

*   إجراء استدعاءات API لإلغاء الاشتراكات التلقائية لدى مزودي الدفع الخارجيين (Stripe / Moyasar) عن بُعد في هذه المرحلة (يُنبَّه المدير فقط قبل استبدال اشتراك `GATEWAY`).
*   بناء جدول علائقي مستقل للمميزات (`PlanFeature`) أو جدول سجل اشتراكات تاريخي مستقل خارج `UserSubscription` و`FinancialAuditLog` (ما لم يُقرّر خيار الجدول المساعد للمنح في قرار المعمارية لاحقاً).
*   إعادة هيكلة نظام العمولات (`Affiliate`) أو بوابات الدفع الأساسية خارج حدود ربط الباقات الثلاث وحماية التداخل.

## Critical User Journeys (CUJs)

### CUJ 1: تعديل باقة وأسعارها الشهرية والسنوية ومميزاتها من لوحة الإدارة
*   **Given**: المدير مسجل دخول في `/admin` والعملة الرسمية في `CurrencyConfig` هي `USD`.
*   **When**: يفتح المدير تبويب الباقات، يختار باقة (`Pro` أو `Business`)، يحدّث الاسم أو الوصف بالعربية/الإنجليزية أو المميزات التسويقية، يحدد السعر الشهري والسنوي بـ `USD` (مع ترك `SAR`/`KWD`/`EGP` على التحويل التلقائي أو تثبيت سعر إقليمي مخصص لإحداها)، ويضبط حدود `PlanQuota`.
*   **Then**: يرفض النظام أي سعر صفري على الباقات المدفوعة، يحفظ التعديل مع `FinancialAuditLog`، يُبطل كاش `"subscription-plans"` عبر `revalidateTag`، وتظهر الأسعار والمميزات المحدثة فوراً في `/pricing` و`/` و`/checkout` بجميع العملات دون تطغّي `PRICING_PLANS`.

### CUJ 2: إسناد باقة لمستخدم يدوياً من لوحة الإدارة (`ADMIN_GRANT`)
*   **Given**: حساب مستخدم نشط على الباقة المجانية (مثل `جلال قشطي` أو `مكتبة السفير`).
*   **When**: يبحث المدير عنه في تبويب المشتركين أو يضغط إجراء "إدارة الاشتراك" من صفه في تبويب المستخدمين، ويختار الباقة `Pro` أو `Business`، ودورة الفوترة (`YEARLY` أو مدة مخصصة)، ونمط `ADMIN_GRANT` مع ذكر السبب.
*   **Then**: يُنشأ/يُحدث سجل `UserSubscription` بمصدر `ADMIN_GRANT` و`amountPaid: 0` و`gatewaySubscriptionId: null`، وتُزامَن رتبة الحساب غير الإداري إلى `PRO` في PostgreSQL وطبقة الحافة دون إنشاء فاتورة `0.00` أو تلويث MRR، وتُسجل العملية في `FinancialAuditLog`، ويحصل المستخدم فوراً على حصص الباقة الجديدة.

### CUJ 3: تمديد أو إلغاء أو تخفيض اشتراك مستخدم مع تسجيل دفعة خارجية اختيارياً
*   **Given**: مستخدم يمتلك اشتراكاً قائماً (`GATEWAY` أو `ADMIN_GRANT` أو `MANUAL_ADMIN`).
*   **When**: يختار المدير إما تسجيل دفعة خارجية (تحويل بنكي) بإصدار فاتورة `FinancialInvoice` برقم مرجعي محلي `tx_manual_...` وتمديد الفترة، أو جدولة الإلغاء بنهاية الفترة (`cancelAtPeriodEnd: true`)، أو الإلغاء الفوري والعودة إلى `free`.
*   **Then**: تُحفظ التغييرات داخل معاملة قاعدة بيانات ذرية (`$transaction`) مع فحص التزامن ومنع أثر أي webhook قديم أو مستبعد، وتنعكس الحالة الحقيقية (`ACTIVE` / `ADMIN_GRANT` / `cancelAtPeriodEnd` / `CANCELED`) فوراً في لوحة المستخدم (`DashboardPlanPopover` و`SubscriptionActivePlanCard`) دون عروض مضللة مثل تجديد مقابل `0.00`.

--------------------------------------------------------------------------------

## Technical Plan (Architecture)

### 1. نموذج البيانات الموحد والمنح الإداري المنفصل (`AdminSubscriptionGrant`)

بناءً على اعتماد **الخيار المعماري رقم 2**، يُفصل سجل المنح الإدارية المجانية تماماً عن سجل اشتراكات بوابات الدفع والتحصيل المدفوع، مع توسيع بيانات التسويق على `SubscriptionPlan` دون استحداث جدول منفصل للمميزات:

```mermaid
flowchart LR
    subgraph Admin["لوحة الإدارة (/admin)"]
        PlansUI["إدارة الباقات والمصفوفة\n(Free / Pro / Business)"]
        SubsUI["تبويب المشتركين + نافذة الاشتراك\n(AdminUsersTab & Subscribers)"]
    end

    subgraph DB["PostgreSQL (Prisma 6.4)"]
        SP["SubscriptionPlan\n+ featuresJson + isPopular\n+ descriptionEn / badgeEn"]
        PP["PlanPrice\n(USD إلزامي + تثبيت اختياري)"]
        PQ["PlanQuota\n+ maxSocials"]
        US["UserSubscription (1:1)\nGATEWAY أو MANUAL_ADMIN (>0)"]
        AG["AdminSubscriptionGrant (1:N)\nADMIN_GRANT (سجل وتواريخ مستقلة)"]
        INV["FinancialInvoice\nللمدفوعات الفعلية > 0 فقط"]
        AUD["FinancialAuditLog\nbefore/after لجميع التدخلات"]
    end

    subgraph Runtime["طبقة التشغيل والعميل"]
        RES["Unified Entitlement Resolver\ngetCreatorQuotaEntitlements\ngetActiveSubscription"]
        CACHE["revalidateTag('subscription-plans')\n+ markUserAuthStateInEdge (role only)"]
        UI["/pricing + /checkout\n+ DashboardPlanPopover\n+ clearCachedDashboardPlan (localStorage)"]
    end

    PlansUI --> SP & PP & PQ & AUD
    PlansUI --> CACHE --> UI
    SubsUI --> AG
    SubsUI --> US & INV
    SubsUI --> AUD
    SubsUI --> CACHE
    SP & PQ & US & AG --> RES --> UI
```

#### التعديلات البنيوية على النماذج (`prisma/schema.prisma`):
1. **`SubscriptionPlan`:** إضافة الحقول الاختيارية:
   * `descriptionEn String?` و`badgeEn String?` (لإزالة فراغ الوصف والشارات في النسختين الإنجليزية والفرنسية).
   * `isPopular Boolean @default(false)` (لتمييز `Pro` من قاعدة البيانات).
   * `featuresJson Json?` (تخزين مصفوفة `{ ar: string[], en: string[], fr?: string[] }` للمميزات التسويقية التكميلية، بينما تُشتق المميزات الإجرائية من `PlanQuota`).
2. **`PlanQuota`:** إضافة `maxSocials Int @default(4)` لإزالة الرقم الثابت (`4` مقابل `20`) من `active-subscription-quota.server.ts` وربطه فعلياً بالباقة (`Free: 4`, `Pro: 15`, `Business: 30` أو `9999`).
3. **`AdminSubscriptionGrant` (جديد — وفق الخيار المعماري 2):**
   * الحقول: `id`, `userId` (`User @relation onDelete: Cascade`), `planId` (`SubscriptionPlan`), `status` (`"ACTIVE" | "EXPIRED" | "REVOKED"`), `billingCycle` (`"MONTHLY" | "YEARLY" | "LIFETIME" | "CUSTOM"`), `startsAt DateTime @default(now())`, `expiresAt DateTime?` (`null` فقط لـ `LIFETIME`), `grantedByAdminId String`, `reason String`, `revokedByAdminId String?`, `revokedAt DateTime?`, `revokeReason String?`, `createdAt`, `updatedAt`.
   * الفهارس: `@@index([userId, status, expiresAt])`, `@@index([planId, status])`.
   * *القاعدة التشغيلية:* عند منح باقة إدارية (`ADMIN_GRANT`) لمستخدم، تُعطل أي منحة إدارية نشطة سابقة له (`status: "REVOKED"`) وتُنشأ منحة جديدة — مع **ترك `UserSubscription` الخاص ببوابة الدفع (`GATEWAY`) سليماً دون مساس**. وعند انتهاء المنحة المؤقتة أو سحبها، يسترجع المستخدم تلقائياً الأيام المتبقية من اشتراك البوابة إن وُجد، أو يعود إلى `free`.
4. **`UserSubscription`:** الإبقاء على `userId @unique` للمسارات المالية الحقيقية فقط (`GATEWAY` عبر Webhooks أو `MANUAL_ADMIN` عند تسجيل دفعة خارجية مدفوعة فعلياً بقيمة `amountTotal > 0` مصحوبة بـ `FinancialInvoice`). إضافة فهرسين للأداء (`@@index([planId, status])`, `@@index([status, currentPeriodEnd])`).

---

### 2. محرك حسم الصلاحيات الموحد (`Unified Entitlement Resolver`)

توحيد الدوال المتناثرة في `src/shared/lib/active-subscription-quota.server.ts` و`subscription-where.server.ts` و`active-subscription.helper.ts`:

1. **مرجعية الحسم (`resolveEffectiveEntitlement(userId)`):**
   * جلب `UserSubscription` (`userId`) وأحدث `AdminSubscriptionGrant` سارية (`status: "ACTIVE"` و`expiresAt === null || expiresAt > now`) بالإضافة إلى باقة `free` الافتراضية.
   * تحديد الاشتراك الفعلي عبر مقارنة المصدرين (إذا وُجدت منحة إدارية سارية ومفعل معها اشتراك بوابة دفع، تُرجّح الباقة ذات `sortOrder` الأعلى، وإلا السارية منهما؛ وإذا كان الناتج `slug === "free"` يُعامل دوماً كـ `isSubscribed: false` لضمان عدم تمرير `free` كاشتراك مدفوع).
   * إرجاع الحقل الصريح `entitlementSource`: `"ADMIN_GRANT" | "GATEWAY" | "MANUAL_ADMIN" | "FREE"`، والحالة الفعلية (`ACTIVE | TRIAL | PAST_DUE | CANCELED | EXPIRED | FREE`)، وكافة حصص `PlanQuota` (بما فيها `maxSocials`, `customCssAllowed`, `allowPrioritySupport`).
2. **ثابت موحد للحدود غير المحدودة (`isUnlimitedQuota`):**
   * دالة مركزية في `src/shared/types/subscription.types.ts` تتعامل مع `<= 0 || >= 9999` بشكل موحد عبر `PlanPricingCard` و`SubscriptionQuotasGrid` و`DashboardPlanPopover` و`links-crud.service.ts`.
3. **اتساق الحالات والأحداث المجدولة (`Cron`):**
   * إصلاح `anonymizeDeletedAccountTx` لتعطيل `AdminSubscriptionGrant` + كتابة `"CANCELED"` (لام واحدة) عبر الحالات `["ACTIVE", "TRIAL", "PAST_DUE"]`.
   * تحديث `expireStaleUserSubscriptions` (المرتبط بـ `/api/cron/marketing-automations`) ليُنهي أيضاً منح `AdminSubscriptionGrant` المنتهية (`expiresAt <= now` -> `status: "EXPIRED"`), ويعيد احتساب دور `User.role` (`PRO` ↔ `USER` مع حماية `ADMIN` عبر `canUpdateNonAdminRole`) فقط إذا لم يبقَ للمستخدم أي اشتراك أو منحة أخرى سارية!
   * استدعاء `markUserAuthStateInEdge(userId, { role })` **دون** `minIatMs` أو إبطال `UserSession` حتى تنعكس الصلاحية فوراً دون تسجيل خروج المستخدم.

---

### 3. كتالوج الباقات (`Free, Pro, Business`) ونظام التسعير بالعملة الرسمية `USD`

1. **الباقات الثلاث القياسية (`free`, `pro`, `business`):**
   * استبدال هيكل الباقات في `SUBSCRIPTION_PLANS_SEED` و`PRICING_PLANS` و`PRICING_FAQS` و`PricingComparisonTable` و`DAILY_AI_LIMITS` و`FALLBACK_MONTHLY_USD`:
     * `free` (`sortOrder: 1`): مجاني (`$0`), حتى 15 رابطاً، 4 شبكات تواصل، عمولة متجر `5%`، قوالب أساسية.
     * `pro` (`sortOrder: 2`, `isPopular: true`): `$14/شهر` و`$140/سنة` (كمثال مرجعي قابل للتعديل من الإدارة)، حتى 100 رابط، 15 شبكة تواصل، دومين مخصص، إزالة الشعار، تحليلات متقدمة، قوالب متقدمة، مواعيد، مساعد AI (`100` يومياً)، عمولة متجر `0%`.
     * `business` (`sortOrder: 3`): `$39/شهر` و`$390/سنة`، روابط غير محدودة (`9999`), شبكات تواصل غير محدودة (`9999`), CSS مخصص، Webhooks صادرة، دعم أولوية، مساعد AI (`500` يومياً)، عمولة متجر `0%`.
   * حماية الـ slugs الأساسية (`free`, `pro`, `business`) من الحذف أو تغيير الـ slug من لوحة الإدارة.
   * تشغيل ترحيل بيانات آمن ومتكرر التطبيق (`idempotent migration/seed sync`): حذف `test-custom-domain-pro` (بعد التأكد من خلوه من المشتركين والفواتير)، ترقية/ربط أي اشتراكات أو فواتير سابقة من `creator` → `pro` ومن `agency` → `business` (أو إبقائهما `isActive: false` إذا وجد أرشيف تاريخي)، وتحديث `LAUNCH50` إلى `["pro", "business"]`.
2. **سد ثغرة الأسعار الصفرية ودعم جميع عملات `CurrencyConfig`:**
   * مواءمة `CURRENCIES_SEED` و`resolveDefaultCatalog` في الكود لتتطابق مع قاعدة البيانات (`USD` هو `isBaseCurrency: true`).
   * إعادة بناء `PlanPricingMatrix.tsx` ليقرأ العملات النشطة مباشرة من `currencies` (`AdminCurrencyItem[]`) باحترام `decimals` (مثل `KWD: 3`):
     * حقلا **`USD MONTHLY`** و**`USD YEARLY`** هما المرجع الإلزامي.
     * بقية العملات تظهر افتراضياً على وضع **"تحويل تلقائي (`Auto FX`)"** مع عرض القيمة المحسوبة لحظياً من `exchangeRateToUSD` ولا يُحفظ لها صف `PlanPrice` في القاعدة.
     * عند تفعيل مفتاح **"سعر مخصص مثبت"** لعملة معينة (مثل `SAR`)، يُحفظ/يُحدّث صف `PlanPrice` لها؛ وعند إلغائه يُحذف صف `PlanPrice` في `syncPlanPrices` ليعود التحويل التلقائي فوراً.
     * التحقق من المدخلات في الواجهة والخادم: رفض حفظ أي سعر `<= 0` لأي باقة غير `free` (`400 Bad Request`).
3. **إلغاء هيمنة `PRICING_PLANS` الثابتة وتحديث الكاش:**
   * استبدال كود التجاوز في `src/app/pricing/page.tsx` بحيث تأتي البيانات من دالة خادمية مغلفة بـ `unstable_cache(..., ["subscription-plans"], { tags: ["subscription-plans"] })` (وتظهر `PRICING_PLANS` كـ fallback فقط إذا تعذر الوصول للقاعدة).
   * تنفيذ `revalidateTag("subscription-plans")` و`revalidatePath("/pricing")` و`revalidatePath("/")` بعد أي إنشاء/تعديل/حذف لباقة أو حصصها أو أسعار صرف العملات.
   * تحديث `CheckoutPageClient.tsx` لقراءة الباقات الحية من API/Server بدل الاعتماد على `PRICING_PLANS`.

---

### 4. واجهات ونقاط نهاية إدارة اشتراكات المستخدمين

1. **نقاط نهاية الإدارة الجديدة (محمية بـ `enforceSameOrigin` + `requireAdminSession(request)`):**
   * `GET /api/admin/subscriptions/subscribers`: قائمة المشتركين والمنح (تدعم التصفية حسب `planSlug`, `status`, `source: "GATEWAY" | "ADMIN_GRANT" | "MANUAL_ADMIN" | "EXPIRING_SOON"`, والبحث النصي بالاسم/البريد/اسم المستخدم) عبر استعلام موحد يشترك مع `getAdminUsersList`.
   * `POST /api/admin/users/[id]/subscription`: تعيين أو تعديل اشتراك المستخدم بإحدى آليتين واضحتين:
     * **`action: "GRANT"` (منحة إدارية مجانية `ADMIN_GRANT`):** تتطلب `planSlug`, `billingCycle` (`MONTHLY | YEARLY | LIFETIME | CUSTOM`), `expiresAt` (عند `CUSTOM`), و`reason`. تُنفذ في `prisma.$transaction`: تلغي أي منحة `ADMIN_GRANT` سابقة نشطة، تنشئ سجل `AdminSubscriptionGrant` جديد، تزامن `User.role` (إن لم يكن `ADMIN`) + `markUserAuthStateInEdge`, وتُسجل لقطة `before/after` في `FinancialAuditLog` **دون** إنشاء `FinancialInvoice` أو التأثير على `MRR`.
     * **`action: "MANUAL_PAYMENT"` (تسجيل تحصيل خارجي مدفوع `MANUAL_ADMIN`):** يتطلب `planSlug`, `billingCycle`, `currency`, `amountPaid > 0`, `paymentReference`, و`idempotencyKey`. يتحقق الخادم من `CurrencyConfig` والضريبة (`computeVatBreakdown`), ينشئ `FinancialInvoice` بمعرّف محلي `tx_manual_<uuid>` (حتى لا تستدعي عمليات الاسترداد أي PSP حي)، يحدّث `UserSubscription` (`gatewayCode: "MANUAL_ADMIN"`), ويسجل `FinancialAuditLog`.
   * `PATCH /api/admin/users/[id]/subscription`: تمديد المدة (`extendDays` أو `expiresAt` جديد)، أو جدولة الإلغاء (`cancelAtPeriodEnd: boolean`), أو السحب/الإلغاء الفوري (`action: "REVOKE_GRANT" | "CANCEL_IMMEDIATE"`)، مع رفض التعديل على المستخدمين المحذوفين (`isDeleted: true`) وإظهار تحذير صريح في الواجهة إذا كان للمستخدم `gatewaySubscriptionId` نشط على Stripe/Moyasar.
   * توحيد مخرجات `upsertAdminPlan` لتمر عبر نفس دالة التحويل التسلسلي في `getAdminPlans` (`AdminSubscriptionPlanItem`)، وتحديث `GET /api/admin/users` لإرجاع ملخص `effectiveSubscription` (`planSlug`, `planNameAr/En`, `source`, `status`, `expiresAt`).
2. **هندسة واجهة لوحة التحكم (`AdminSubscriptionsContainer` & `AdminUsersTab`):**
   * إزالة التكرار بين `AdminSubscriptionsContainer` و`AdminFinancialsContainer`: اعتماد حاوية الشرائح في `AdminConsoleShell` مع إضافة تبويب رابع في التنقل الفرعي: `"subscribers"` (المشتركون والمنح) بجانب `"plans"` و`"quotas"` و`"coupons"`.
   * إنشاء مكون مشترك واحد **`UserSubscriptionEditorModal`** (يقبل `user` و`plans[]` و`onUpdated`) يُفتح من صفوف تبويب المشتركين **ومن** زر جديد في `AdminUserRow.tsx` (الذي سيعرض شارة الباقة الفعلية والمصدر وتاريخ الانتهاء).
   * إصلاح مسح الكاش في `src/features/dashboard/hooks/dashboard-plan.helper.ts` (`clearCachedDashboardPlan` يحذف أيضاً مفتاح `localStorage` ويعيد الجلب عند `focus`/`visibilitychange`), وتحديث `SubscriptionActivePlanCard` و`DashboardPlanPopover` لعرض شارات وحالات `ADMIN_GRANT`, `TRIAL`, `LIFETIME`, `cancelAtPeriodEnd`, `PAST_DUE` بشكل دقيق ودون إظهار تجديد مقابل `0.00`.

---

## Non-Functional Requirements

* **الأمان والصلاحيات (`Security & Privacy`):** جميع مسارات التعديل الجديدة والقديمة تمر عبر `enforceSameOrigin(request)` و`requireAdminSession(request)` مع تمرير `request` لحل اللغة. يُمنع تعديل اشتراكات الحسابات المحذوفة، وتُحفظ رتبة `ADMIN` من التغيير العرضي عبر `canUpdateNonAdminRole`.
* **الأداء والتخزين المؤقت (`Performance & Latency`):** يُحمّل الكتالوج العام عبر `unstable_cache` مع `revalidateTag("subscription-plans")` فور الحفظ، وتُضاف فهارس مركّبة على `AdminSubscriptionGrant(userId, status, expiresAt)` و`UserSubscription(planId, status)` لتسريع فحص الحصص ولوحة المشتركين.
* **النشر والترحيل والتراجع (`Rollout & Rollback`):** ترحيل مخطط Prisma (`prisma migrate dev` مع التحقق عبر `npm run db:migrate:diff`) متبوعاً بسكربت توحيد بيانات متكرر التطبيق (`free, pro, business` + تنظيف `test-custom-domain-pro` + تحديث `LAUNCH50`). يمكن التراجع بإبقاء `creator`/`agency` المعطلين قابلين لإعادة التفعيل دون حذف البيانات التاريخية.

--------------------------------------------------------------------------------

## Alternatives Considered

### Alternative A: توسيع نموذج `UserSubscription` (`1:1`) بحقول المصدر أو إزالة `@unique userId`
*   **Pros**: الإبقاء على `1:1` يكتفي باستعلام `findUnique` واحد في `getCreatorQuotaEntitlements` دون إضافة جدول جديد، بينما تسمح إزالة `@unique` بحفظ تاريخ الصفوف داخل الجدول نفسه.
*   **Cons**: المسار `1:1` يستبدل بيانات اشتراك بوابة الدفع (`gatewaySubscriptionId`) عند منح المستخدم منحة مؤقتة ولا يستعيد أيام البوابة المدفوعة عند انتهائها؛ أما إزالة `@unique` فتكسر كافة استعلامات `findUnique` و`upsert` في مسارات الدفع والـ webhooks والاختبارات الحالية.
*   **Reason for Rejection**: Rejected by author: تم اعتماد الخيار رقم 2 (نموذج مستقل `AdminSubscriptionGrant` فوق `UserSubscription`) للحفاظ على اشتراكات البوابات المدفوعة دون مساس أثناء المنح المؤقتة ولعزل السجل الإداري عن الفواتير والمدفوعات.

### Alternative B: إنشاء جدول علائقي مستقل للمميزات التسويقية (`PlanFeature`)
*   **Pros**: تطبيع كامل لقائمة البنود التسويقية لكل باقة مع إمكانية ترتيبها وإعادة استخدامها عبر علاقات SQL.
*   **Cons**: يضيف جدولاً وعملية CRUD مستقلة، ويخلق خطراً دائماً بتناقض النص التسويقي مع الصلاحيات الفعلية المفروضة في `PlanQuota` (مثلاً عرض ميزة الدومين المخصص تسويقياً بينما `allowCustomDomain = false` برمجياً).
*   **Reason for Rejection**: Rejected by author: اشتقاق المزايا الإجرائية مباشرة من `PlanQuota` مع حقل `featuresJson` تكميلي على `SubscriptionPlan` يمنع الانفصال بين التسويق والتطبيق الفعلي.

### Alternative C: إصدار فواتير `FinancialInvoice` بقيمة `0.00` عند كل منحة إدارية `ADMIN_GRANT`
*   **Pros**: توحيد ظاهر لسجل كل التفعيلات في جدول الفواتير وتوليد إيصال للمستخدم لكل منحة.
*   **Cons**: يلوّث عداد `totalInvoices` وإحصائيات الضريبة (VAT/ZATCA) وسجل المعاملات في `getAdminTransactions` و`getFinancialOverview` بفواتير غير نقدية لا تمثل تحصيلًا مالياً فعلياً.
*   **Reason for Rejection**: Rejected by author: المنح المجانية تُوثق في `AdminSubscriptionGrant` و`FinancialAuditLog` فقط، بينما يقتصر إصدار `FinancialInvoice` على التحصيل الإلكتروني (`GATEWAY`) أو التحصيل اليدوي المدفوع فعلياً (`MANUAL_ADMIN` بقيمة `amountTotal > 0`).

### Alternative D: صفحة وجدول مستخدمين مستقل بالكامل لإدارة اشتراكات المستخدمين
*   **Pros**: فصل شكلي كامل في شجرة مكونات لوحة الإدارة عن جدول `AdminUsersTab`.
*   **Cons**: يكرر استعلامات البحث والترقيم وواجهات عرض المستخدمين ومزامنة الحالة، كما يجبر المدير على التنقل بين صفحتين لتعديل صلاحية مستخدم أثناء مراجعة حسابه.
*   **Reason for Rejection**: Rejected by author: إعادة استخدام `getAdminUsersList` (مع فلاتر المشتركين) ومكون `UserSubscriptionEditorModal` مشتركاً بين التبويب الفرعي `"subscribers"` وصفوف `AdminUserRow` يمنع تكرار الجداول والمنطق.

### Alternative E: فرض حذف الموارد الزائدة عند التخفيض إلى الباقة المجانية (`free`)
*   **Pros**: تطابق صارم في قاعدة البيانات بحيث لا يمتلك حساب `free` أكثر من 15 رابطاً غير مؤرشف أو أي نطاق مخصص.
*   **Cons**: فقدان غير متوقع لإعدادات المستخدم (`Profile.domainVerified`, `themeKey`, أرشفة روابط حيوية) إذا انتهى اشتراكه مؤقتاً ثم جدّده لاحقاً.
*   **Reason for Rejection**: تطبيق المنع غير التدميري وقت التشغيل (`getCreatorQuotaEntitlements`) يحافظ على بيانات المستخدم في قاعدة البيانات عند التخفيض المؤقت ويمنع فقط المزايا والزيادات الجديدة دون تخريب الإعدادات.

--------------------------------------------------------------------------------

## Detailed Implementation

تُنفَّذ الخطة عبر **7 حزم متسلسلة مترابطة** في قائمة تنفيذ موحدة (مع احترام سقف `feature-modular-structure` البالغ ~150 سطراً مستهدفاً و250 سطراً أقصى لكل ملف عبر استخراج وحدات صغيرة متخصصة):

### الحزمة 1: قاعدة البيانات والترحيل والبذر الرسمي (`Schema, Migration & Seed Sync`)
1. **`prisma/schema.prisma`** *(تعديل)*:
   * توسيع `SubscriptionPlan` بإضافة `descriptionEn String?`, `badgeEn String?`, `isPopular Boolean @default(false)`, `featuresJson Json?` لدعم العرض المترجم والمميزات التكميلية من القاعدة.
   * توسيع `PlanQuota` بإضافة `maxSocials Int @default(4)`.
   * إنشاء نموذج `AdminSubscriptionGrant` (وفق الخيار المعماري 2): `id`, `userId`, `planId`, `status` (`ACTIVE | EXPIRED | REVOKED`), `billingCycle` (`MONTHLY | YEARLY | LIFETIME | CUSTOM`), `startsAt`, `expiresAt`, `grantedByAdminId`, `reason`, `revokedByAdminId?`, `revokedAt?`, `revokeReason?`, `createdAt`, `updatedAt`, مع علاقات على `User` و`SubscriptionPlan` وفهرسين `@@index([userId, status, expiresAt])` و`@@index([planId, status])`.
   * تحديث تعليقات `UserSubscription.status` لتشمل `TRIAL` بجانب `ACTIVE, PAST_DUE, CANCELED, EXPIRED`, وإضافة فهرسين `@@index([planId, status])` و`@@index([status, currentPeriodEnd])`.
2. **`prisma/migrations/<timestamp>_plans_business_and_admin_grants/migration.sql`** *(إنشاء via `prisma migrate dev`)*:
   * ترحيل آمن يضيف الأعمدة الجديدة وجدول `AdminSubscriptionGrant` والفهارس، والتحقق من خلوه من الانحراف عبر `npm run db:migrate:diff`.
3. **`prisma/data/financials-plans.ts`** *(تعديل)*:
   * استبدال `SUBSCRIPTION_PLANS_SEED` لتصبح الباقات الثلاث الرسمية فقط (`free`, `pro`, `business`) مع `descriptionEn`, `badgeEn`, `isPopular`, `featuresJson`, و`maxSocials` (`4`, `15`, `9999`), وبأسعار `USD` قياسية شهرية وسنوية (`0`, `14/140`, `39/390`) وبدون صفوف `0` زائفة.
   * تحديث `LAUNCH_COUPON_SEED.applicablePlanSlugs` إلى `["pro", "business"]`.
4. **`prisma/data/financials-gateways-currencies.ts`** و**`src/shared/server/currency-catalog.server.ts`** *(تعديل)*:
   * تعديل `CURRENCIES_SEED` و`resolveDefaultCatalog` لجعل `USD` هي `isBaseCurrency: true` و`SAR` `isBaseCurrency: false` بما يطابق الواقع الفعلي في قاعدة البيانات.
5. **`prisma/seed-financials.ts`** و**`prisma/sync-financial-plans.ts`** *(تعديل + سكربت ترحيل متكرر التطبيق)*:
   * إضافة دالة `migrateLegacyPlansToThreeTiers` متكررة التطبيق: تنشئ/تحدّث `free`, `pro`, `business`؛ تحذف `test-custom-domain-pro` إن خلت من الفواتير والمشتركين؛ تنقل/تربط أي اشتراكات أو فواتير سابقة من `creator` → `pro` ومن `agency` → `business` (مع الإبقاء على القديمة `isActive: false` إذا ارتبطت بأرشيف تاريخي)؛ تحدّث `PromotionCoupon.applicablePlanSlugs`؛ وتنظف أي صفوف `PlanPrice` غير مجانية قيمتها `0`.

### الحزمة 2: العقود المشتركة ومحرك الصلاحيات الموحد (`Shared Contracts & Entitlement Resolver`)
6. **`src/shared/types/subscription.types.ts`** *(إنشاء)*:
   * تعريف العقود المشتركة بين الخادم والعميل: `BillingCycle`, `SubscriptionStatus`, `EntitlementSource` (`"ADMIN_GRANT" | "GATEWAY" | "MANUAL_ADMIN" | "FREE"`), `PlanQuotaConfig`, `LocalizedFeaturesJson`, وثابت `UNLIMITED_QUOTA_THRESHOLD = 9999` ودالة `isUnlimitedQuota(value)` ومحدد الباقات المحمية `PROTECTED_PLAN_SLUGS = ["free", "pro", "business"]`.
7. **`src/shared/lib/active-subscription-quota.server.ts`** و**`src/shared/lib/subscription-where.server.ts`** *(تعديل)*:
   * دمج استعلام `UserSubscription` + `AdminSubscriptionGrant` السارية (`status === "ACTIVE"` و`expiresAt === null || expiresAt > now`) في `resolveEffectiveEntitlement(userId)`: يُرجّح `AdminSubscriptionGrant` السارية أو الباقة ذات `sortOrder` الأعلى، ويفرض اعتبار `plan.slug === "free"` دائماً كـ `isSubscribed: false`.
   * تضمين `maxSocials`, `customCssAllowed`, `allowPrioritySupport`, و`effectiveSource` في `getCreatorQuotaEntitlements` و`getActiveSubscription` وإرجاع الحالة الحقيقية (`FREE`, `ACTIVE`, `TRIAL`, `PAST_DUE`, `CANCELED`, `EXPIRED`) بدل إرجاع `"ACTIVE"` دائماً عند عدم الاشتراك.
8. **`src/shared/lib/pricing-calculator.ts`** و**`src/shared/constants/pricing-plans.ts`** *(تعديل)*:
   * تحديث `FALLBACK_MONTHLY_USD` و`PRICING_PLANS` إلى `free, pro, business` (strictly fallback only) مع تسجيل تحذير عند السقوط للاحتياط وإزالة تكرار `BillingCycle`.
9. **`src/features/subscriptions/server/public-plans.service.ts`** و**`src/features/subscriptions/server/plan-cache.helper.ts`** *(تعديل + إنشاء)*:
   * تغليف جلب الباقات النشطة (`getCachedPublicSubscriptionPlans`) بـ `unstable_cache` من `next/cache` تحت وسم `"subscription-plans"`, مع دالة `invalidateSubscriptionPlansCache()` تستدعي `revalidateTag("subscription-plans")` و`revalidatePath("/pricing")` و`revalidatePath("/")`.
10. **`src/features/subscriptions/server/active-subscription.helper.ts`** و**`src/app/api/cron/marketing-automations/route.ts`** *(تعديل)*:
    * تحديث `expireStaleUserSubscriptions` لتعطيل منح `AdminSubscriptionGrant` المنتهية (`expiresAt <= now` → `EXPIRED`), ثم فحص ما إذا كان للمستخدم أي اشتراك أو منحة أخرى سارية قبل تخفيض `User.role` إلى `"USER"` (باستخدام `canUpdateNonAdminRole`) ومزامنة `markUserAuthStateInEdge(userId, { role })` دون `minIatMs`.
11. **`src/features/admin/server/account-anonymization.helper.ts`** *(تعديل)*:
    * إصلاح التهجئة إلى `"CANCELED"` وتوسيع التصفية لتشمل `["ACTIVE", "TRIAL", "PAST_DUE"]` وتعطيل أي `AdminSubscriptionGrant` نشطة عند حذف الحساب.
12. **`src/features/subscriptions/server/subscription-checkout.helper.ts`**, **`src/features/ai/server/ai-copilot.service.ts`**, **`src/features/ai/server/ai-copilot-exec.service.ts`**, **`src/features/payouts/server/payout-balance.helper.ts`**, **`src/features/domains/server/dns-verification.service.ts`**, **`src/features/appointments/server/services.service.ts`** *(تعديل)*:
    * تحديث خرائط الأسعار وحصص AI (`DAILY_AI_LIMITS`: `free: 0`, `pro: 100`, `business: 500`, وحساب الأدمن على `"business"`).
    * إغلاق فجوة فحص انتهاء الفترة في `payout-balance.helper.ts` و`hasAiProductQuotaAllowance`, وتوحيد رسائل الخطأ المترجمة لتشير إلى `Pro` و`Business`.

### الحزمة 3: واجهات برمجة الإدارة (`Admin Plans, Currencies & User Subscriptions APIs`)
13. **`src/features/admin/server/financials/plans.service.ts`** و**`src/features/admin/server/financials/plan-validation.helper.ts`** *(تعديل + إنشاء)*:
    * التحقق الصارم من المدخلات: رفض الأسعار `<= 0` لأي باقة غير `free`، التحقق من `billingCycle`, `maxLinks`, `maxSocials`, `storeCommissionRate in [0, 100]`، ومنع حذف/تغيير slug الباقات المحمية (`free, pro, business`).
    * تحديث `syncPlanPrices` بحيث يدعم **حذف/إلغاء تثبيت** صفوف `PlanPrice` غير المرسلة (لتمكين العودة إلى التحويل التلقائي `Auto FX` من `USD`).
    * توحيد تسلسل الإرجاع في `upsertAdminPlan` ليطابق `AdminSubscriptionPlanItem`, واستدعاء `invalidateSubscriptionPlansCache()` بعد كل حفظ/حذف/تعديل حصص.
    * معالجة `P2025` (عدم وجود الباقة عند `PUT`) بإرجاع `404` نظيف بدل `400`.
14. **`src/app/api/admin/financials/plans/route.ts`**, **`[id]/route.ts`**, **`quotas/route.ts`** *(تعديل)*:
    * تطبيق التحقق الصارم على جسم الطلب (`request.json().catch(() => null)`) وإرجاع رموز `400`/`404` الواضحة مع `await params` حسب معيار Next.js 15.
15. **`src/features/admin/server/financials/currencies.service.ts`** *(تعديل)*:
    * استدعاء `invalidateSubscriptionPlansCache()` عند تغيير أسعار الصرف أو تفعيل/تعطيل عملة في `CurrencyConfig`.
16. **`src/features/admin/server/admin-user-subscription.service.ts`** *(إنشاء)*:
    * `listAdminUserSubscriptions(filters)`: استعلام مشترك ومفهرس يدعم التصفية حسب `search`, `planSlug`, `status`, `source` (`ADMIN_GRANT` | `GATEWAY` | `MANUAL_ADMIN` | `FREE`).
    * `grantAdminSubscription(targetUserId, input, adminId)`: معاملة `$transaction` ترفض `isDeleted: true`, تبطل أي `AdminSubscriptionGrant` نشطة سابقة، تنشئ المنحة الجديدة (`MONTHLY | YEARLY | LIFETIME | CUSTOM`), تزامن `User.role` (دون مساس `ADMIN`) + `markUserAuthStateInEdge` (دون `minIatMs`), وتسجل `before/after` في `FinancialAuditLog` **دون** إنشاء `FinancialInvoice`.
    * `recordManualPaidSubscription(targetUserId, input, adminId)`: يتطلب `idempotencyKey` (مربوط بـ `FinancialInvoice.clientReferenceId`) ومبلغ `> 0`, يتحقق من `CurrencyConfig` والضريبة, ينشئ `FinancialInvoice` بمعرّف `tx_manual_<uuid>` و`gatewayCode: "MANUAL_ADMIN"`, يحدث `UserSubscription` مع حماية التزامن، ويسجل `FinancialAuditLog`.
    * `updateAdminUserSubscription(targetUserId, patch, adminId)`: تمديد مدة المنحة أو الاشتراك، جدولة `cancelAtPeriodEnd`, أو السحب/الإلغاء الفوري (`REVOKE_GRANT` / `CANCEL_IMMEDIATE`), مع تحديث `User.role` إلى `"USER"` فقط إذا لم يبق مصدر آخر نشط، واستدعاء `revalidatePath` لملف المستخدم.
17. **`src/features/admin/server/admin-users.service.ts`** و**`src/features/admin/server/admin-analytics.service.ts`** و**`src/features/admin/server/admin-analytics-metrics.helper.ts`** *(تعديل)*:
    * تضمين ملخص `effectiveSubscription` في `getAdminUsersList` وتوحيد فلتر `"pro"` و`proSubscribersCount` على `status: { in: ["ACTIVE", "TRIAL"] }` مع استثناء `amountPaid <= 0` في حسابات MRR والتفريق بين المشتركين المدفوعين والمنح الإدارية.
    * تمرير `request` إلى `requireAdminSession(request)` في `src/app/api/admin/users/route.ts` و`[id]/delete/route.ts`.
18. **`src/app/api/admin/subscriptions/subscribers/route.ts`** و**`src/app/api/admin/users/[id]/subscription/route.ts`** و**`src/features/admin/server.ts`** *(إنشاء + تعديل)*:
    * نقاط API محمية بـ `enforceSameOrigin(request)` و`requireAdminSession(request)` وفحص `await params` لتنفيذ عمليات العرض والمنح والتحصيل اليدوي والتمديد والإلغاء.

### الحزمة 4: مكونات الإدارة وتوحيد الحاويات (`Admin UI Refactor & Subscribers Management`)
19. **`src/features/admin/types/financial.types.ts`** و**`system.types.ts`** *(تعديل)*:
    * إضافة `descriptionEn`, `badgeEn`, `isPopular`, `featuresJson` لـ `AdminSubscriptionPlanItem`, إضافة `maxSocials` لـ `AdminPlanQuotaConfig`, إضافة `"subscribers"` لـ `SubscriptionSubTab`, وإضافة عقود `AdminUserSubscriptionItem` و`AdminSubscriptionMutationInput`.
20. **`src/features/admin/services/admin-financials.client.ts`** و**`src/features/admin/services/admin-console.client.ts`** و**`src/features/admin/hooks/useAdminFinancials.ts`** *(تعديل)*:
    * دوال العميل لـ `GET /api/admin/subscriptions/subscribers`, `POST/PATCH /api/admin/users/[id]/subscription`, واستبدال رسائل الخطأ العربية الثابتة في `useAdminFinancials` بمفاتيح i18n.
21. **`src/features/admin/components/payments/modals/PlanEditorModal.tsx`**, **`modals/plans/PlanGeneralFields.tsx`**, **`modals/plans/PlanPricingMatrix.tsx`**, و**`modals/plans/PlanFeaturesEditor.tsx`** *(تعديل + إنشاء)*:
    * إضافة حقول `descriptionEn`, `badgeEn`, مفتاح `isPopular`, ومحرر بنود `featuresJson` بالعربية والإنجليزية.
    * إعادة تصميم `PlanPricingMatrix.tsx` لتعمل ديناميكياً على جميع عملات `CurrencyConfig` (من الحالة النشطة `currencies`) باحترام `decimals`: حقل `USD` إجباري، وبقية العملات على وضع `"Auto FX"` مع معاينة فورية وزر تبديل `"سعر مخصص مثبت"` لتفادي ثغرة الأسعار الصفرية.
22. **`src/features/admin/components/payments/tabs/PlansSubTab.tsx`**, **`PlanQuotasSubTab.tsx`**, **`modals/coupons/CouponPlanSelector.tsx`**, **`CouponDiscountFields.tsx`**, **`tabs/coupons/CouponsTable.tsx`**, **`tabs/quotas/PlanQuotasNumericLimits.tsx`** *(تعديل)*:
    * تعديل شبكة `PlansSubTab` إلى 3 أعمدة (`lg:grid-cols-3`), إضافة حقل `maxSocials` في `PlanQuotasNumericLimits`, توحيد الافتراضيات عبر `DEFAULT_QUOTAS`, استبدال `DEFAULT_PLAN_SLUGS` بـ `["pro", "business"]`, وإضافة اختيار العملة الديناميكي في الكوبونات بدل `"SAR"` الثابتة.
23. **`src/features/admin/components/payments/tabs/SubscribersSubTab.tsx`** و**`modals/UserSubscriptionEditorModal.tsx`** *(إنشاء)*:
    * شاشة إدارة اشتراكات المستخدمين: بحث وفلاتر (`الباقة`، `الحالة`، `المصدر: منحة إدارية / بوابة دفع / تحصيل يدوي`)، جدول المشتركين والمنح، ونافذة `UserSubscriptionEditorModal` (تسمح باختيار باقة `free/pro/business`, دورة الفوترة أو تاريخ انتهاء مخصص, نمط `ADMIN_GRANT` مع سبب المنح مقابل `MANUAL_ADMIN` مع مبلغ وعملة ورقم مرجعي وفاتورة, التمديد بالأيام, `cancelAtPeriodEnd`, والإلغاء الفوري مع تحذير عند وجود `gatewaySubscriptionId` نشط).
24. **`src/features/admin/components/payments/AdminFinancialsContainer.tsx`**, **`AdminConsoleShell.tsx`**, **`subscriptions/SubscriptionsSubTabNav.tsx`**, **`subscriptions/AdminSubscriptionsContainer.tsx`**, **`constants/admin-financial-slices.tsx`**, **`constants/admin-tabs.ts`**, **`components/AdminUsersTab.tsx`**, **`components/AdminUserRow.tsx`**, **`src/features/admin/index.ts`** *(تعديل)*:
    * إزالة التكرار بتمرير `AdminSubscriptionsContainer` كحاوية قسم الاشتراكات الموحدة (مع شريط التبويب الفرعي الرباعي: `plans | quotas | coupons | subscribers` وتمرير `availablePlanSlugs` الصحيح لـ `CouponEditorModal`), وإزالة `ADMIN_TAB_TITLES` والنصوص العربية الثابتة المكررة، وتمرير `plansCount` للشريط الجانبي.
    * تحديث `AdminUserRow.tsx` لعرض شارة الباقة الفعلية والمصدر (`Free / Pro / Business` + `ADMIN_GRANT` إن وجد) وتاريخ الانتهاء، مع زر سريع يفتح `UserSubscriptionEditorModal` المشتركة نفسه وتحديث الصف لحظياً عبر callback.

### الحزمة 5: واجهات التسعير العام ولوحة المستخدم والدفع (`Public Pricing, Checkout & Dashboard Sync`)
25. **`src/app/pricing/page.tsx`**, **`src/features/landing/components/PricingComparisonTable.tsx`**, **`PricingBannerSection.tsx`**, **`PricingCard.tsx`**, **`PricingTierCard.tsx`**, **`src/features/landing/constants/pricing-plans.ts`**, **`constants/i18n/landing-pricing-tiers.ts`**, **`utils/pricing-banner-helper.ts`** *(تعديل)*:
    * إزالة التجاوز الثابت `if (staticMatch) return staticMatch;` ليُعرض محتوى الباقات وأوصافها وشاراتها ومميزاتها من `SubscriptionPlan` + `PlanQuota` المخزنة في قاعدة البيانات عبر `getCachedPublicSubscriptionPlans()`, مع شبكة ثلاثية الأعمدة وجدول مقارنة ديناميكي بـ 3 أعمدة (`Free`, `Pro`, `Business`).
26. **`src/features/subscriptions/components/CheckoutPageClient.tsx`**, **`CheckoutBillingCycleToggle.tsx`**, **`src/features/landing/components/SubscriptionCheckoutModal.tsx`**, **`src/features/subscriptions/hooks/useSubscriptionCheckout.ts`** *(تعديل)*:
    * قراءة تفاصيل الباقة المختارة من بيانات API الحية حسب `slug` مع السقوط الآمن لـ `PRICING_PLANS` كـ skeleton فقط، تنسيق التوفير السنوي باستخدام `roundMoney` واحترام خانات العملة، وتنفيذ مسح كاش الخطة بعد التفعيل.
27. **`src/features/dashboard/hooks/dashboard-plan.helper.ts`**, **`useDashboardPlan.ts`**, **`components/DashboardPlanBadge.tsx`**, **`components/DashboardPlanPopover.tsx`** *(تعديل)*:
    * إصلاح `clearCachedDashboardPlan` ليمسح مفتاح `localStorage` الفعلي وإضافة إعادة الجلب الذكي عند `focus`/`visibilitychange`.
    * استبدال شرط `"vip"` الميت بشارات متميزة لـ `pro` و`business`, وإظهار مصدر المنحة `ADMIN_GRANT` و`TRIAL` و`LIFETIME` و`cancelAtPeriodEnd` بوضوح دون افتراض تجديد تلقائي مقابل `0.00`.
28. **`src/features/settings/components/subscription/SubscriptionActivePlanCard.tsx`**, **`SubscriptionQuotasGrid.tsx`**, **`InvoicePrintModal.tsx`**, **`useSettingsSubscription.ts`** *(تعديل)*:
    * دعم عرض حالات `ADMIN_GRANT`, `TRIAL`, `PAST_DUE`, `CANCELED`, `EXPIRED`, `LIFETIME` و`cancelAtPeriodEnd` بدقة، عرض كافة حصص `PlanQuota` الأساسية، استخدام `isUnlimitedQuota`, تحسين صف الفاتورة وشرط الضريبة في `InvoicePrintModal`, ومسح كاش الباقة بعد الإلغاء.

### الحزمة 6: الترجمات والرسائل الموحدة (`i18n Alignment`)
29. **`src/shared/i18n/dictionaries/{ar,en,fr}.pricing.ts`**, **`{ar,en,fr}.admin-fin.ts`**, **`{ar,en,fr}.extra.ts`**, **`{ar,en,fr}.admin.ts`**, **`src/shared/i18n/utils/settings-api-i18n.ts`** *(تعديل)*:
    * تحديث نصوص الباقات وجدول المقارنة للباقات الثلاث (`Free`, `Pro`, `Business`), إزالة مرجعية `"VIP"` و`"SAR"` الثابتة، إضافة مفاتيح تبويب المشتركين ونافذة إدارة اشتراك المستخدم ورسائل أخطاء `useAdminFinancials`، وتوفير ترجمة شارات `"الأكثر اختياراً"` / `"للعلامات التجارية"` في `src/shared/utils/accent-contrast.ts`.

### الحزمة 7: الاختبارات وبوابات التحقق (`Testing & Verification`)
30. **`tests/unit/pricing-calculator.test.ts`**, **`tests/unit/pricing-copy-consistency.test.ts`**, **`tests/unit/pricing-page.test.ts`**, **`tests/unit/admin-subscriptions-sidebar.test.tsx`**, **`tests/unit/ai-copilot.test.ts`**, **`tests/unit/audit-v6-subscriptions-quotas-and-ledger.test.ts`**, **`tests/e2e-live-test.mjs`** *(تعديل)*:
    * تحديث اختبارات الأسعار والنسخ لتعكس `free, pro, business`، إزالة توقعات `creator`/`agency` القديمة، وضمان تغطية `AdminSubscriptionsContainer` بتبويبه الرابع.
31. **`tests/unit/admin-user-subscription.test.ts`** و**`tests/unit/effective-entitlement-resolver.test.ts`** و**`tests/integration/admin-subscriptions-plans.test.ts`** *(إنشاء)*:
    * تغطية وحدة وتكامل كاملة لـ: منع الأسعار الصفرية للباقات المدفوعة، عمل `Auto FX` عند غياب `PlanPrice`, حفظ اشتراك `GATEWAY` سليم عند منح `AdminSubscriptionGrant` مؤقت واستعادته بعد الانتهاء/السحب، عدم توليد فاتورة لـ `ADMIN_GRANT`, توليد فاتورة `tx_manual_...` لـ `MANUAL_ADMIN`, حماية `ADMIN` عبر `canUpdateNonAdminRole`, idempotency لسكربت الترحيل، ومسح `localStorage` في `clearCachedDashboardPlan`.
    * بوابات التحقق النهائية عند التنفيذ: `npm run prisma:validate`, `npm run db:migrate:diff`, `npm run test:unit`, `npm run test:integration`, `npm run lint`, `npm run build`.



