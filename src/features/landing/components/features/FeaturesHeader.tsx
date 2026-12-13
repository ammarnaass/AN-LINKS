"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { getLandingContent } from "../../constants/i18n";

export function FeaturesHeader() {
  const { locale } = useTranslation();
  const f = getLandingContent(locale).features;

  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
      <div className="flex flex-col gap-3">
        <span className="text-xs uppercase tracking-widest text-primary font-bold">{f.tag}</span>
        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-on-surface">{f.title}</h2>
      </div>
      <p className="text-sm text-on-surface-variant max-w-md">{f.subtitle}</p>
    </div>
  );
}
