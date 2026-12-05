import { escapeHtml } from "@/shared/lib/html-escape";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import type { BundleDeliverableItem } from "./bundle-fulfillment.service";

function resolveBaseUrl(): string {
  return (
    process.env.NEXTAUTH_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "https://anlinks.dev"
  ).replace(/\/$/, "");
}

function toAbsoluteUrl(urlOrPath: string): string {
  if (/^https?:\/\//i.test(urlOrPath)) return urlOrPath;
  return `${resolveBaseUrl()}${urlOrPath.startsWith("/") ? "" : "/"}${urlOrPath}`;
}

/** Picks the primary course/membership portal URL from a direct order or its bundle deliverables. */
export function resolvePrimaryCoursePortalUrl(
  coursePortalUrl: string | null,
  bundleDeliverables: BundleDeliverableItem[]
): string | null {
  if (coursePortalUrl) return coursePortalUrl;
  const courseItem = bundleDeliverables.find(
    (d) => (d.productType === "COURSE" || d.productType === "MEMBERSHIP") && Boolean(d.accessUrl)
  );
  return courseItem?.accessUrl || null;
}

/** Sends a transactional email with refreshed course/membership portal links to the buyer. */
export async function sendCourseOrBundleAccessEmail(params: {
  buyerEmail: string;
  productTitle: string;
  coursePortalUrl: string | null;
  bundleDeliverables: BundleDeliverableItem[];
}): Promise<void> {
  const accessLinks: Array<{ title: string; url: string }> = [];
  if (params.coursePortalUrl) {
    accessLinks.push({ title: params.productTitle, url: toAbsoluteUrl(params.coursePortalUrl) });
  } else {
    for (const item of params.bundleDeliverables) {
      if ((item.productType === "COURSE" || item.productType === "MEMBERSHIP") && item.accessUrl) {
        accessLinks.push({ title: item.productTitle, url: toAbsoluteUrl(item.accessUrl) });
      }
    }
  }
  if (accessLinks.length === 0) return;

  const listHtml = accessLinks
    .map(
      (l) =>
        `<li style="margin:8px 0;"><strong>${escapeHtml(l.title)}:</strong> <a href="${escapeHtml(l.url)}" style="color:#4edea3;">فتح بوابة الدورة</a></li>`
    )
    .join("");
  const html = `<div dir="rtl" style="font-family:Arial,sans-serif;max-width:540px;margin:auto;padding:24px;background:#0f172a;color:#f8fafc;border-radius:16px;"><h2 style="color:#4edea3;margin-top:0;">تم تفعيل وصولك إلى ${escapeHtml(params.productTitle)}</h2><p>يمكنك الدخول إلى محتوى دورتك أو عضويتك عبر الرابط المحدّث التالي:</p><ul>${listHtml}</ul></div>`;
  const text = accessLinks.map((l) => `${l.title}: ${l.url}`).join("\n");

  await sendTransactionalEmail({
    to: params.buyerEmail,
    subject: `رابط الدخول المحدّث: ${params.productTitle} | AN LINKS`,
    html,
    text,
  }).catch(() => {});
}
