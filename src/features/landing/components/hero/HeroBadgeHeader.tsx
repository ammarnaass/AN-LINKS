"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";

export function HeroBadgeHeader() {
  const { t } = useTranslation();

  return (
    <>
      <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-surface-container-high/70 backdrop-blur-md shadow-sm mb-6 border border-outline-variant/25">
        <span className="w-2 h-2 rounded-full bg-primary-container animate-ping" />
        <span className="text-xs sm:text-sm font-semibold text-primary tracking-wide">{t("hero.badge")}</span>
      </div>

      <h1 className="text-3xl sm:text-5xl lg:text-[56px] text-center font-bold text-on-surface max-w-4xl tracking-tight leading-[1.18] mb-6">
        {t("hero.titlePart1")}{" "}
        <span className="text-primary drop-shadow-[0_0_24px_rgba(16,185,129,0.35)]">
          {t("hero.titleHighlight")}
        </span>{" "}
        {t("hero.titlePart2")}
      </h1>

      <p className="text-base sm:text-lg text-on-surface-variant text-center max-w-2xl mb-10 leading-relaxed">
        {t("hero.subtitle")}
      </p>
    </>
  );
}
