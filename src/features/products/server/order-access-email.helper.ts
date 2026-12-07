import { escapeHtml } from "@/shared/lib/html-escape";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getMailerStrings, resolveMailLocale, wrapMailCard } from "@/shared/i18n/utils/mailer-i18n";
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
  locale?: Locale | string | null;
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

  const mailLocale = resolveMailLocale(params.locale);
  const copy = getMailerStrings(mailLocale);
  const listHtml = accessLinks
    .map(
      (l) =>
        `<li style="margin:8px 0;"><strong>${escapeHtml(l.title)}:</strong> <a href="${escapeHtml(l.url)}" style="color:#4edea3;">${escapeHtml(copy.courseOpenBtn)}</a></li>`
    )
    .join("");
  const html = wrapMailCard({
    locale: mailLocale,
    title: copy.courseTitle(params.productTitle),
    bodyHtml: `<p>${escapeHtml(copy.courseIntro)}</p><ul>${listHtml}</ul>`,
  });
  const text = accessLinks.map((l) => `${l.title}: ${l.url}`).join("\n");

  await sendTransactionalEmail({
    to: params.buyerEmail,
    subject: copy.courseSubject(params.productTitle),
    html,
    text,
  }).catch(() => {});
}
