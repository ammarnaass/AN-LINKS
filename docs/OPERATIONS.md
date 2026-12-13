# دليل التشغيل (Operations Runbook)

> المرجع التشغيلي لعمليات قاعدة البيانات، النسخ الاحتياطي، الاحتفاظ بالبيانات، والإصدار.
> أي إجراء هنا يجب أن يُنفَّذ على نسخة اختبارية أولاً.

---

## 1. سير عمل الهجرات (الإلزامي)

```
تعديل prisma/schema.prisma
  → npx prisma migrate dev --name <slug>   (محلياً فقط)
  → مراجعة migration.sql يدوياً
  → npm run db:migrate:diff                (بوابة الانحراف)
  → CI: npx prisma migrate deploy          (قاعدة فارغة)
  → إنتاج: نسخة احتياطية → migrate deploy → فحص صحة
```

**ممنوع تماماً:** `npx prisma db push` على أي قاعدة مشتركة أو إنتاجية.

`npm run db:migrate:diff` يشغّل `scripts/check-migration-parity.sh`، الذي يقارن
مجموعة عبارات `CREATE` بين ملفات الهجرات والمخطط، ويتحقق أن كل عمود/قيد تضيفه
هجرة ما زال موجوداً في `schema.prisma`. لا يحتاج قاعدة ظل (shadow database).

---

## 2. تسوية قاعدة أُنشئت بـ `db push` (Baselining)

تُطبّق **مرة واحدة** على قاعدة تحتوي الجداول فعلياً لكن بدون جدول
`_prisma_migrations`. الأعراض: `prisma migrate deploy` يفشل بـ **P3005**
(`The database schema is not empty`) أو `prisma migrate status` يقول إن
`0001_init` و`0002_preferred_locale` غير مطبّقتين.

### 2.1 التحقق قبل التسوية

```bash
npm run db:migrate:diff          # يجب أن يطبع OK
npx prisma validate
```

### 2.2 نسخة احتياطية (إلزامية)

```bash
pg_dump --format=custom --no-owner --no-acl \
  "$DATABASE_URL" > backup-$(date +%Y%m%dT%H%M%S).dump
pg_restore --list backup-*.dump | head   # تحقق أن الملف سليم
```

### 2.3 التسوية

```bash
npx prisma migrate resolve --applied 0001_init
npx prisma migrate resolve --applied 0002_preferred_locale
npx prisma migrate status        # يجب: Database schema is up to date!
npx prisma migrate deploy        # يطبّق 0003_currency_decimals وما بعدها
```

### 2.4 فحص ما بعد التسوية

```sql
-- لا أعمدة مالية Float متبقية بعد الهجرة القادمة
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public' AND data_type = 'double precision'
ORDER BY table_name;

-- العمود الجديد موجود وبالقيم الصحيحة
SELECT code, decimals FROM "CurrencyConfig" ORDER BY code;
```

**معايير القبول:** `migrate status` نظيف، `db:migrate:diff` = OK،
`SELECT code, decimals FROM "CurrencyConfig"` يعرض `KWD=3` وباقي العملات `2`.

### 2.5 التراجع

لا يوجد rollback جزئي. عند فشل الهجرة:
1. أوقف الكتابة (وضع الصيانة).
2. استعد النسخة الاحتياطية: `pg_restore --clean --if-exists -d "$DATABASE_URL" backup-*.dump`.
3. أعد التحقق بـ `migrate status`، ثم أصلح الهجرة وأعد المحاولة.

---

## 3. قائمة نشر الإنتاج

1. نسخة احتياطية + التحقق من سلامتها.
2. `npx prisma migrate deploy` (لا `db push`).
3. `curl -fsS https://<domain>/api/health` → 200.
4. دخان يدوي: تسجيل الدخول، صفحة بايو عامة، دفع sandbox، استقبال webhook.
5. مراقبة 30 دقيقة (معدل 5xx، زمن الاستجابة).
6. خطة تراجع جاهزة.

---

## 4. الأسرار والبذر

- البذر يتطلب `SEED_ADMIN_PASSWORD` (12 حرفاً على الأقل).
- البذر يرفض العمل على قاعدة غير محلية إلا مع `ALLOW_PRODUCTION_SEED=true`.
- `RESET_SEED_PASSWORDS=true` وحده يعيد كتابة كلمات مرور الحسابات المبذورة.
- عند تدوير `PAYMENT_ENCRYPTION_KEY`: لا تُبدّل المفتاح القديم قبل إعادة تشفير
  الأسرار المخزّنة. راجع `docs/VERCEL_DEPLOYMENT.md`.

```bash
# تدوير أسرار محلية
openssl rand -base64 32    # NEXTAUTH_SECRET / MEDIA_ENTITLEMENT_SECRET
openssl rand -hex 32       # PAYMENT_ENCRYPTION_KEY
openssl rand -hex 24       # CRON_SECRET
```

---

## 5. الاحتفاظ بالبيانات (Retention)

| البيانات | المدة | الإجراء |
|---|---|---|
| `UserSession` | `expiresAt + 7d` | حذف |
| `PasswordResetToken` / `EmailVerificationToken` | `expiresAt + 1d` | حذف |
| `LinkClick` | 180d | تجميع في `DailyLinkStat` ثم حذف |
| `WebhookOutbox` (DELIVERED) | 30d | حذف |
| `SecurityAuditLog` | 365d | أرشفة ثم حذف |
| طلب حذف حساب | مهلة 14d | تجهيل الهوية آلياً |

> مسار التنظيف الآلي (`/api/cron/retention`) جزء من الموجة 2 ولم يُنفَّذ بعد.
> حتى تنفيذه، تُنفَّذ عمليات الحذف يدوياً عبر استعلامات مراجعة، مع نسخة احتياطية أولاً.

---

## 6. النسخ الاحتياطي والاستعادة

| البند | الهدف |
|---|---|
| RPO | ≤ 15 دقيقة (PITR إن توفّر) |
| RTO | ≤ ساعتين |
| نسخة يومية | 30 يوماً |
| نسخة أسبوعية | 12 أسبوعاً |
| اختبار استعادة | شهرياً على بيئة معزولة |

**إلزامي:** تسجيل مزوّد النسخ، المسؤول، وأمر الاستعادة في هذا الملف عند تغيير المزوّد.
