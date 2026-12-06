"use client";

import React from "react";
import { Award, ShieldCheck } from "lucide-react";
import { getFontClass, toIntlLocale, useTranslation } from "@/shared/i18n";

function maskStudentEmail(email: string | null | undefined, fallback: string): string {
  if (!email) return fallback;
  const [local, domain] = email.split("@");
  if (!domain) return fallback;
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

export interface CertificateVerificationViewProps {
  courseTitle: string;
  studentName?: string | null;
  studentEmail?: string | null;
  certificateCode: string;
  issuedAt: string;
}

export function CertificateVerificationView({
  courseTitle,
  studentName,
  studentEmail,
  certificateCode,
  issuedAt,
}: CertificateVerificationViewProps) {
  const { locale, direction, t } = useTranslation();
  const studentDisplay = studentName || maskStudentEmail(studentEmail, t("portals.certificates.verifiedStudent"));

  return (
    <main className={`min-h-screen bg-surface text-on-surface flex items-center justify-center p-6 ${getFontClass(locale)}`} dir={direction}>
      <div className="max-w-xl w-full rounded-3xl bg-surface-container-low border-2 border-emerald-500/40 p-8 text-center space-y-5 shadow-2xl">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-400 text-xs font-bold">
          <ShieldCheck className="w-4 h-4" /> {t("portals.certificates.verifiedBadge")}
        </div>
        <Award className="w-14 h-14 text-amber-400 mx-auto" />
        <h1 className="text-2xl font-black">{courseTitle}</h1>
        <p className="text-sm text-on-surface-variant">
          {t("portals.certificates.certifiesPrefix")}{" "}
          <strong className="text-on-surface">{studentDisplay}</strong>{" "}
          {t("portals.certificates.certifiesSuffix")}
        </p>
        <div className="pt-4 border-t border-outline-variant/30 flex items-center justify-between text-xs text-on-surface-variant">
          <span>
            {t("portals.certificates.issuedAtLabel")}{" "}
            {new Date(issuedAt).toLocaleDateString(toIntlLocale(locale))}
          </span>
          <span className="font-mono font-bold text-primary" dir="ltr">{certificateCode}</span>
        </div>
      </div>
    </main>
  );
}
