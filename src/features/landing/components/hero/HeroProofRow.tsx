"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { getLandingContent } from "../../constants/i18n";

export function HeroProofRow({ displayHandle }: { displayHandle: string }) {
  const { locale } = useTranslation();
  const proof = getLandingContent(locale).heroProof;

  return (
    <div className="flex flex-wrap items-center justify-center gap-6 mb-16 text-xs text-on-surface-variant">
      <div className="flex items-center gap-2 bg-surface-container/60 px-3 py-1.5 rounded-full border border-outline-variant/25">
        <span className="relative flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary-container opacity-75" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-primary-container" />
        </span>
        <span className="text-primary font-medium font-mono" dir="ltr">
          anlinks.dev/{displayHandle} {proof.available}
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="material-symbols-outlined text-primary text-[18px]">language</span>
        <span>{proof.rtl}</span>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="material-symbols-outlined text-tertiary text-[18px]">payments</span>
        <span>{proof.localPayments}</span>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="material-symbols-outlined text-secondary text-[18px]">credit_card_off</span>
        <span>{proof.noCard}</span>
      </div>
    </div>
  );
}
