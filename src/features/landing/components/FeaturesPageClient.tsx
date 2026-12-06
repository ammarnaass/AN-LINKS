"use client";

import React from "react";
import { useTranslation, getFontClass } from "@/shared/i18n";
import { LandingHeader } from "./LandingHeader";
import { FeaturesHero } from "./FeaturesHero";
import { FeaturesDetailGrid } from "./FeaturesDetailGrid";
import { AlternativeComparison } from "./AlternativeComparison";
import { LandingFooter } from "./LandingFooter";

export function FeaturesPageClient() {
  const { direction, locale } = useTranslation();
  const fontClass = getFontClass(locale);

  return (
    <div
      className={`min-h-screen flex flex-col bg-surface text-on-surface selection:bg-primary-container selection:text-on-primary-container ${fontClass}`}
      dir={direction}
    >
      <LandingHeader />

      <main className="flex-1 pt-12 pb-20">
        <FeaturesHero />
        <FeaturesDetailGrid />
        <AlternativeComparison />
      </main>

      <LandingFooter />
    </div>
  );
}
