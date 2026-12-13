# دليل المساهمة

## 1. بنية الميزات (إلزامية)

```
src/features/<feature>/
├── index.ts          # الدخول العام — آمن للعميل والخادم (لا كود خادم)
├── server.ts         # الدخول من الخادم فقط (اختياري، عند وجود كود خادم)
├── components/       # مكوّنات React (Client)
├── server/           # منطق الخادم: services، helpers، queries
├── hooks/            # React hooks
├── types.ts          # الأنواع العامة للميزة
└── <name>.validator.ts  # تحقق المدخلات (إن وُجد)
```

**قواعد مفروضة آلياً** (`tests/unit/audit-v12-modular-structure.test.ts`):

| القاعدة | الحد |
|---|---|
| كل ملف | ≤ 250 سطراً (الهدف ≤ 200) |
| كل ميزة | لها `index.ts` |
| لا استيراد عميق عابر للميزات | استخدم `@/features/<x>` فقط |
| لا `server/` داخل مكوّن عميل | يُستورد عبر `server.ts` من الخادم فقط |
| لا `fetch()` مباشر في مكوّنات الواجهة | استخدم خدمة أو hook |

**لماذا `index.ts` و`server.ts` منفصلان؟** `index.ts` يُستورد من مكوّنات العميل،
لذلك يجب ألا يجرّ `prisma` أو `next/headers` إلى حزمة المتصفح. `server.ts` هو نقطة
الدخول الخادمية، ولا يُستورد إلا من Route Handlers أو Server Components.

## 2. الكود المشترك

- `src/shared/lib/` — أدوات عديمة الاعتماد على الميزات (مثل `currency-units.ts`، `crypto.ts`، `rate-limiter.ts`).
- `src/shared/i18n/` — القواميس والأدوات.
- لا تضع منطق ميزة في `shared/`؛ ولا تستورد `shared/` من `features/` بشكل دائري.

## 3. المال والعملات

- لا تستخدم `amount * 100` ولا `toFixed(2)` أبداً.
- استخدم `toMinorUnits` / `fromMinorUnits` / `currencyDecimals` من `@/shared/lib/currency-units`.
- الأسّ يُقرأ من `CurrencyConfig.decimals`، وقيمته الافتراضية مطابقة لـ ISO 4217.

## 4. قاعدة البيانات

- كل تغيير في `prisma/schema.prisma` يمر بهجرة: `npx prisma migrate dev --name <slug>`.
- **ممنوع `prisma db push`** في أي بيئة مشتركة.
- قبل الدفع: `npm run db:migrate:diff` يجب أن يطبع `OK`.
- راجع `docs/OPERATIONS.md` لإجراءات التسوية والنسخ الاحتياطي.

## 5. البوابات قبل كل commit

```bash
npx tsc --noEmit
npm run lint -- --max-warnings 0
npm run test:unit
npm run build
```

أي تغيير يمسّ الدفع أو المصادقة أو الهجرات يحتاج أيضاً مراجعة يدوية لسيناريو
الاختبار في `tests/unit/` أو `tests/integration/`.

## 6. الأخطاء والرسائل

- لا تُرجع `error.message` من أي مسار API.
- كل رسالة جديدة تُضاف إلى القواميس الثلاثة (ar/en/fr) مع الحفاظ على التطابق.
- سجّل التفاصيل خادمياً فقط، بدون PII أو أسرار.

## 7. الأسرار

- لا تُودع مفاتيح حقيقية أو كلمات مرور، حتى في الأمثلة أو الوثائق.
- `.env.example` يستخدم قيماً غير صالحة عمداً (`<generate-with: openssl rand -hex 32>`).
- البذر يتطلب `SEED_ADMIN_PASSWORD` ويرفض القواعد غير المحلية افتراضياً.
