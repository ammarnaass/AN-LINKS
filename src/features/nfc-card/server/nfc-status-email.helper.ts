import { escapeHtml } from "@/shared/lib/html-escape";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import type { NfcOrderDTO } from "../types/nfc-orders.types";

const SUBJECT_MAP: Record<"PRINTED" | "IN_TRANSIT" | "DELIVERED", Record<"ar" | "en" | "fr", string>> = {
  PRINTED: {
    ar: "تمت طباعة وبرمجة بطاقة NFC الخاصة بك",
    en: "Your NFC Card Has Been Printed & Programmed",
    fr: "Votre carte NFC a été imprimée et programmée",
  },
  IN_TRANSIT: {
    ar: "تم شحن بطاقة NFC الخاصة بك",
    en: "Your NFC Card Is On The Way",
    fr: "Votre carte NFC est en transit",
  },
  DELIVERED: {
    ar: "تم تسليم بطاقة NFC الخاصة بك",
    en: "Your NFC Card Was Delivered",
    fr: "Votre carte NFC a été livrée",
  },
};

export function dispatchNfcOrderStatusEmail(params: {
  email: string;
  preferredLocale?: string | null;
  status: "PRINTED" | "IN_TRANSIT" | "DELIVERED";
  dto: NfcOrderDTO;
}) {
  const loc = params.preferredLocale === "en" ? "en" : params.preferredLocale === "fr" ? "fr" : "ar";
  const subject = SUBJECT_MAP[params.status][loc];
  const trackLine = params.dto.trackingNumber
    ? `<p>Tracking: <strong>${escapeHtml(params.dto.trackingNumber)}</strong>${params.dto.trackingUrl ? ` — <a href="${escapeHtml(params.dto.trackingUrl)}">${escapeHtml(params.dto.trackingUrl)}</a>` : ""}</p>`
    : "";
  void sendTransactionalEmail({
    to: params.email,
    subject,
    html: `<div style="font-family:sans-serif;line-height:1.6"><h3>${escapeHtml(subject)}</h3><p>${escapeHtml(params.dto.recipientName)} — ${escapeHtml(params.dto.city)}</p>${trackLine}</div>`,
  }).catch(() => {});
}
