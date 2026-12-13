"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { getLandingTemplates } from "../../constants/i18n";

export function GalleryHeader() {
  const { locale } = useTranslation();
  const gallery = getLandingTemplates(locale);

  return (
    <div className="flex flex-col items-center text-center gap-3 mb-12">
      <span className="text-xs uppercase tracking-widest text-primary font-bold">{gallery.tag}</span>
      <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-on-surface">{gallery.title}</h2>
      <p className="text-sm text-on-surface-variant max-w-xl">{gallery.subtitle}</p>
    </div>
  );
}
