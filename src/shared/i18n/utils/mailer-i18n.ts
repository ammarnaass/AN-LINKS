import type { Locale } from "../types/i18n.types";
import { getDirection, normalizeLocale } from "./direction";
import { escapeHtml } from "@/shared/lib/html-escape";
import { getMailerEnStrings, getMailerFrStrings } from "./mailer-i18n-en-fr.copy";

export function resolveMailLocale(locale?: string | null): Locale {
  return normalizeLocale(locale);
}

/** Shared dark-card email container with locale direction (`rtl` / `ltr`). */
export function wrapMailCard(params: {
  locale: Locale;
  title: string;
  bodyHtml: string;
  ctaUrl?: string;
  ctaLabel?: string;
  footerHtml?: string;
  bannerText?: string;
}): string {
  const dir = getDirection(params.locale);
  const banner = params.bannerText
    ? `<div style="background:#eab308;color:#000;padding:6px 12px;border-radius:6px;font-weight:bold;font-size:11px;margin-bottom:16px;display:inline-block;">${escapeHtml(params.bannerText)}</div>`
    : "";
  const cta =
    params.ctaUrl && params.ctaLabel
      ? `<div style="text-align:center;margin:24px 0;"><a href="${escapeHtml(params.ctaUrl)}" style="background:#4edea3;color:#052e16;text-decoration:none;padding:12px 24px;border-radius:10px;font-weight:bold;display:inline-block;">${escapeHtml(params.ctaLabel)}</a></div>`
      : "";
  const footer = params.footerHtml
    ? `<div style="margin-top:20px;font-size:12px;color:#94a3b8;border-top:1px solid #1e293b;padding-top:14px;">${params.footerHtml}</div>`
    : "";

  return `<div dir="${dir}" lang="${params.locale}" style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px;background:#0f172a;color:#f8fafc;border-radius:16px;border:1px solid #1e293b;">${banner}<h2 style="color:#4edea3;margin-top:0;">${escapeHtml(params.title)}</h2><div style="line-height:1.7;color:#cbd5e1;">${params.bodyHtml}</div>${cta}${footer}</div>`;
}

export function getMailerStrings(locale: Locale) {
  if (locale === "en") return getMailerEnStrings();
  if (locale === "fr") return getMailerFrStrings();
  return {
    resetTitle: "استعادة كلمة المرور | AN LINKS",
    resetSubject: "إعادة تعيين كلمة المرور | AN LINKS",
    resetBody: "تلقينا طلباً لإعادة تعيين كلمة المرور الخاصة بحسابك. اضغط على الزر أدناه لتعيين كلمة مرور جديدة (صالح لمدة ساعة واحدة):",
    resetCta: "تعيين كلمة مرور جديدة",
    resetOutro: "إذا لم تطلب تغيير كلمة المرور، يمكنك تجاهل هذه الرسالة بأمان.",
    resetText: "لإعادة تعيين كلمة المرور، افتح الرابط التالي:",
    verifyTitle: "تأكيد البريد الإلكتروني | AN LINKS",
    verifySubject: "تأكيد البريد الإلكتروني | AN LINKS",
    verifyBody: "مرحباً بك في AN LINKS! اضغط على الزر أدناه لتأكيد بريدك الإلكتروني وتفعيل حسابك بالكامل (صالح لمدة 24 ساعة):",
    verifyCta: "تأكيد البريد الإلكتروني",
    verifyOutro: "إذا لم تقم بإنشاء حساب في AN LINKS، يمكنك تجاهل هذه الرسالة بأمان.",
    verifyText: "لتأكيد بريدك الإلكتروني، افتح الرابط التالي:",
    courseSubject: (t: string) => `رابط الدخول المحدّث: ${t} | AN LINKS`,
    courseTitle: (t: string) => `تم تفعيل وصولك إلى ${t}`,
    courseIntro: "يمكنك الدخول إلى محتوى دورتك أو عضويتك عبر الرابط المحدّث التالي:",
    courseOpenBtn: "فتح بوابة الدورة",
    librarySubject: "رابط استعادة مكتبة مشترياتك | AN LINKS",
    libraryTitle: "مكتبة مشترياتك الرقمية",
    libraryIntro: "يمكنك استعراض جميع ملفاتك ودوراتك وفواتيرك الضريبية عبر الرابط المؤقت التالي (صالح لمدة 30 دقيقة):",
    libraryCta: "فتح مكتبة المشتريات",
    broadcastTestBanner: "⚠️ رسالة تجريبية مسبقة للمعاينة",
    broadcastTestLabel: "تجربة",
    broadcastHeader: (n: string) => `نشرة ${n}`,
    orderWaWithUrl: (t: string, link: string) => `تم تأكيد طلبك لـ "${t}" بنجاح! رابط الوصول: ${link}`,
    orderWaPaid: (t: string, amt: number, cur: string) => `شكراً لشرائك "${t}" (${amt} ${cur}). تم تأكيد طلبك بنجاح.`,
    broadcastFooter: (n: string) => `وصلتك هذه الرسالة لاشتراكك في النشرة البريدية لـ ${n} عبر منصة AN LINKS.`,
    unsubscribe: "إلغاء الاشتراك",
    renewalFallbackTitle: "العضوية الشهرية",
    renewalSubject: (t: string) => `تذكير: عضويتك في "${t}" تنتهي قريباً`,
    renewalTitle: "تنبيه تجديد العضوية ⏳",
    renewalBody: (t: string, d: string) => `تنتهي صلاحية وصولك إلى <strong>${escapeHtml(t)}</strong> بتاريخ <strong>${escapeHtml(d)}</strong>.`,
    renewalNote: "يمكنك إعادة التجديد من صفحة صانع المحتوى للحفاظ على وصولك دون انقطاع (+30 يوماً تضاف لرصيدك الحالي).",
    recoveryFallbackTitle: "منتج رقمي",
    recoverySubject: (t: string) => `تذكير لإتمام طلبك: ${t}`,
    recoveryTitle: "أكمل طلبك الآن ✨",
    recoveryBody: (t: string, amt: string, cur: string) => `لاحظنا أنك بدأت طلب <strong>${escapeHtml(t)}</strong> بقيمة <strong>${amt} ${escapeHtml(cur)}</strong> ولم يكتمل الدفع بعد.`,
    recoveryCta: "العودة لإتمام الطلب",
    recoveryWa: (t: string, amt: string, cur: string, u: string) => `مرحباً! لاحظنا أن طلبك "${t}" (${amt} ${cur}) لم يكتمل بعد. يمكنك إكماله عبر: ${u}`,
    dripRegards: (n: string) => `مع تحيات، ${escapeHtml(n)}`,
    welcomeHeading: "مرحباً بك! 🎉",
    welcomeGiftCta: "تحميل الهدية الترحيبية 🎁",
    welcomeRegards: (n: string) => `تحياتنا،<br/>${escapeHtml(n)} عبر منصة AN LINKS`,
    welcomeUnsub: "إلغاء الاشتراك في هذه النشرة",
    bookingTitles: { confirmed: "تأكيد حجزك", rescheduled: "تحديث موعد الجلسة", cancelled: "إلغاء حجز" },
    bookingHello: (n: string) => `أهلاً <strong>${escapeHtml(n)}</strong>،`,
    bookingLine: (c: string, d: string) => `الموعد مع <strong>${escapeHtml(c)}</strong> بتاريخ: <strong>${escapeHtml(d)}</strong>`,
    bookingReason: (r: string) => `سبب الإلغاء: ${escapeHtml(r)}`,
    bookingJoin: "الدخول إلى الاجتماع",
    bookingManagePre: "لإدارة الموعد أو تغييره:",
    bookingManageLink: "بوابة إدارة الحجز",
    bookingCreatorTitle: (k: string) => `إشعار حجز جديد (${k}) | AN LINKS`,
    bookingServiceLabel: "الخدمة",
    bookingClientLabel: "العميل",
    bookingDateLabel: "الموعد",
    bookingWaWithUrl: (c: string, s: string, cr: string, d: string, u: string) => `أهلاً ${c}! تم تأكيد موعد "${s}" مع ${cr} بتاريخ ${d}. رابط الاجتماع: ${u}`,
    bookingWaNoUrl: (c: string, s: string, cr: string, d: string) => `أهلاً ${c}! تم تأكيد موعد "${s}" مع ${cr} بتاريخ ${d}.`,
  };
}

export function getCheckoutStatusText(
  params: { isPendingLive: boolean; productType: string; isGatedMedia: boolean; coursePortalUrl: string | null },
  locale?: Locale | string | null
): string {
  const l = resolveMailLocale(locale);
  if (l === "en") {
    if (params.isPendingLive) return "Redirecting you safely to complete payment...";
    if (params.productType === "TIP") return "Thank you for your generous support! ❤️";
    if (params.isGatedMedia) return "Exclusive content unlocked successfully 🎉";
    if (params.productType === "LEAD_MAGNET") return "Your free guide has been unlocked and sent 🎁";
    if (params.productType === "BUNDLE") return "Bundle activated with all included items 📦";
    if (params.coursePortalUrl) return "Enrolled! You can access all course lessons now 🎓";
    return "Purchase completed! You can download your product now 🎉";
  }
  if (l === "fr") {
    if (params.isPendingLive) return "Redirection sécurisée vers le paiement...";
    if (params.productType === "TIP") return "Merci pour votre soutien ! ❤️";
    if (params.isGatedMedia) return "Contenu exclusif débloqué avec succès 🎉";
    if (params.productType === "LEAD_MAGNET") return "Votre guide gratuit a été débloqué 🎁";
    if (params.productType === "BUNDLE") return "Pack complet activé avec tous ses contenus 📦";
    if (params.coursePortalUrl) return "Inscription confirmée ! Accédez à vos leçons maintenant 🎓";
    return "Achat confirmé ! Téléchargez votre produit maintenant 🎉";
  }
  if (params.isPendingLive) return "جاري تحويلك لإتمام الدفع بأمان...";
  if (params.productType === "TIP") return "شكراً لدعمك الكريم! تم تسجيل مساهمتك بنجاح ❤️";
  if (params.isGatedMedia) return "تم فتح قفل المحتوى الحصري بنجاح 🎉";
  if (params.productType === "LEAD_MAGNET") return "تم إرسال الدليل المجاني وتفعيله لك بنجاح 🎁";
  if (params.productType === "BUNDLE") return "تم تفعيل الباقة الكاملة وجميع محتوياتها بنجاح 📦";
  if (params.coursePortalUrl) return "تم تسجيلك بنجاح! يمكنك بدء الدراسة والوصول لجميع الدروس الآن 🎓";
  return "تمت عملية الشراء بنجاح! يمكنك تحميل منتجك الآن 🎉";
}
