"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";

export function HeroClaimForm({
  handle,
  setHandle,
  onSubmit,
}: {
  handle: string;
  setHandle: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="w-full max-w-xl p-2.5 bg-surface-container-high/90 backdrop-blur-xl rounded-xl shadow-[0_20px_40px_-10px_rgba(0,0,0,0.8)] mb-4 border border-outline-variant/25">
      <form onSubmit={onSubmit} className="flex flex-col sm:flex-row items-center gap-2">
        <div className="flex items-center w-full px-4 py-2.5 bg-surface-container-lowest rounded-lg flex-1">
          <span className="text-outline text-xs sm:text-sm select-none font-mono" dir="ltr">
            anlinks.dev/
          </span>
          <input
            aria-label={t("hero.claimPlaceholder")}
            className="w-full bg-transparent text-on-surface text-sm sm:text-base placeholder:text-outline focus:outline-none px-2 text-left font-medium"
            dir="ltr"
            placeholder={t("hero.claimPlaceholder")}
            type="text"
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
          />
        </div>
        <button
          className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-primary-container text-on-primary-container text-sm font-bold rounded-lg shadow-[0_0_22px_rgba(16,185,129,0.4)] hover:bg-primary hover:text-on-primary transition-all duration-300 cursor-pointer"
          type="submit"
        >
          <span className="material-symbols-outlined text-[20px]">bolt</span>
          <span>{t("hero.claimButton")}</span>
        </button>
      </form>
    </div>
  );
}
