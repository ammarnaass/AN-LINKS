"use client";

import React, { useState } from "react";
import { Award, Printer, X, ExternalLink, Loader2 } from "lucide-react";
import { getFontClass, toIntlLocale, useTranslation } from "@/shared/i18n";
import { useEscapeKey } from "@/features/bio/utils/modal-a11y";

interface CourseCertificateModalProps {
  isOpen: boolean;
  onClose: () => void;
  productId: string;
  token?: string;
  courseTitle: string;
}

export function CourseCertificateModal({
  isOpen,
  onClose,
  productId,
  token,
  courseTitle,
}: CourseCertificateModalProps) {
  const { locale, direction, t } = useTranslation();
  const [studentName, setStudentName] = useState("");
  const [certificateCode, setCertificateCode] = useState<string | null>(null);
  const [verifyUrl, setVerifyUrl] = useState<string | null>(null);
  const [issuing, setIssuing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEscapeKey(isOpen, onClose);

  if (!isOpen) return null;

  async function handleIssue(e: React.FormEvent) {
    e.preventDefault();
    setIssuing(true);
    setError(null);
    try {
      const res = await fetch(`/api/learn/${encodeURIComponent(productId)}/certificate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, studentName }),
      });
      const d = await res.json();
      if (!res.ok || !d.success) {
        setError(d.error || t("portals.courses.certIssueError"));
        return;
      }
      setCertificateCode(d.certificate?.certificateCode || null);
      setVerifyUrl(d.verifyUrl || null);
    } finally {
      setIssuing(false);
    }
  }

  const issuedDate = new Date().toLocaleDateString(toIntlLocale(locale), {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div
      className={`fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 ${getFontClass(locale)}`}
      dir={direction}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="course-certificate-modal-title"
        className="w-full max-w-2xl rounded-3xl bg-surface-container border-2 border-emerald-500/40 p-8 space-y-6 text-center shadow-2xl"
      >
        <div className="flex items-center justify-between print:hidden">
          <h3 id="course-certificate-modal-title" className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
            <Award className="w-4 h-4" /> {t("portals.courses.certModalBadge")}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="p-1.5 rounded-xl hover:bg-surface-container-high cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!certificateCode ? (
          <form onSubmit={handleIssue} className="space-y-3 text-start">
            <label className="text-xs font-bold text-on-surface block">{t("portals.courses.certNameLabel")}</label>
            <input
              type="text"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder={t("portals.courses.certNamePlaceholder")}
              className="w-full px-3 py-2 rounded-xl bg-surface border border-outline-variant/40 text-xs"
            />
            {error && <p className="text-xs text-error font-medium">{error}</p>}
            <button
              type="submit"
              disabled={issuing}
              className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              {issuing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Award className="w-4 h-4" />}
              <span>{t("portals.courses.certGenerateBtn")}</span>
            </button>
          </form>
        ) : (
          <>
            <div className="p-8 rounded-2xl bg-gradient-to-br from-emerald-950/50 via-surface-container-low to-surface border border-emerald-500/30 space-y-4">
              <Award className="w-12 h-12 text-amber-400 mx-auto" />
              <p className="text-xs uppercase tracking-widest text-emerald-400 font-bold">{t("portals.courses.certAcademy")}</p>
              <h2 className="text-2xl font-black text-on-surface">{t("portals.courses.certHeading")}</h2>
              <p className="text-xs text-on-surface-variant">
                {t("portals.courses.certAwardedTo")}{" "}
                <strong className="text-on-surface">{studentName || t("portals.courses.certDefaultStudent")}</strong>{" "}
                {t("portals.courses.certForCompleting")}
              </p>
              <p className="text-lg font-extrabold text-primary">{courseTitle}</p>
              <div className="pt-4 border-t border-outline-variant/30 flex items-center justify-between text-[11px] text-on-surface-variant">
                <span>{t("portals.courses.certIssuedDate")} {issuedDate}</span>
                <span dir="ltr" className="font-mono font-bold text-primary">{certificateCode}</span>
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-3 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>{t("portals.courses.certPrintPdf")}</span>
              </button>
              {verifyUrl && (
                <a
                  href={verifyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 rounded-xl bg-surface-container-high border border-outline-variant/40 text-xs font-bold flex items-center gap-1.5 text-on-surface"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-primary" />
                  <span>{t("portals.courses.certPublicVerify")}</span>
                </a>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
