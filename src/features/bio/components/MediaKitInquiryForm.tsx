"use client";

import React, { useState } from "react";
import { Briefcase, Send, CheckCircle2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { getAccentContrastTextClass } from "@/shared/i18n/utils/accent-contrast";

interface MediaKitInquiryFormProps {
  username: string;
  accentColor: string;
}

export function MediaKitInquiryForm({ username, accentColor }: MediaKitInquiryFormProps) {
  const { t } = useTranslation();
  const [brandName, setBrandName] = useState("");
  const [email, setEmail] = useState("");
  const [budget, setBudget] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setDoneMessage(null);
    try {
      const res = await fetch(`/api/bio/${encodeURIComponent(username)}/sponsor-inquiry`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brandName, email, budget, message }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || t("portals.mediaKit.submitError"));
        return;
      }
      setDoneMessage(json.message);
      setBrandName("");
      setEmail("");
      setBudget("");
      setMessage("");
    } catch {
      setError(t("portals.mediaKit.connectError"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-6 rounded-3xl bg-surface-container-low border border-outline-variant/30 space-y-4"
    >
      <div className="flex items-center gap-2.5">
        <Briefcase className="w-5 h-5" style={{ color: accentColor }} />
        <h2 className="text-base font-bold text-on-surface">{t("portals.mediaKit.inquiryTitle")}</h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <input
          type="text"
          required
          aria-label={t("portals.mediaKit.brandPlaceholder")}
          placeholder={t("portals.mediaKit.brandPlaceholder")}
          value={brandName}
          onChange={(e) => setBrandName(e.target.value)}
          className="px-3 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-on-surface"
        />
        <input
          type="email"
          required
          aria-label={t("portals.mediaKit.emailPlaceholder")}
          dir="ltr"
          placeholder={t("portals.mediaKit.emailPlaceholder")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="px-3 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-on-surface text-start"
        />
        <input
          type="text"
          aria-label={t("portals.mediaKit.budgetPlaceholder")}
          placeholder={t("portals.mediaKit.budgetPlaceholder")}
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
          className="px-3 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-on-surface"
        />
      </div>

      <textarea
        rows={3}
        required
        aria-label={t("portals.mediaKit.messagePlaceholder")}
        placeholder={t("portals.mediaKit.messagePlaceholder")}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        className="w-full px-3 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-xs text-on-surface"
      />

      {error && <p className="text-xs text-error font-medium">{error}</p>}
      {doneMessage && (
        <p className="text-xs text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" />
          <span>{doneMessage}</span>
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className={`px-5 py-2.5 rounded-xl text-xs font-bold ${getAccentContrastTextClass(accentColor)} flex items-center gap-2 hover:brightness-110 disabled:opacity-50 transition cursor-pointer`}
        style={{ backgroundColor: accentColor }}
      >
        <Send className="w-3.5 h-3.5 rtl:rotate-180" />
        <span>{submitting ? t("portals.mediaKit.submitting") : t("portals.mediaKit.submitInquiry")}</span>
      </button>
    </form>
  );
}
