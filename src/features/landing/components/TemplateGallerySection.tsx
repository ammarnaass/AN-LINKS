"use client";

import React, { useState } from "react";
import type { LandingTemplate } from "../constants/templates-data";
import { useTranslation } from "@/shared/i18n";
import { getLandingTemplates } from "../constants/i18n";
import { GalleryHeader } from "./gallery/GalleryHeader";
import { CategoryTabs } from "./gallery/CategoryTabs";
import { ShowcaseCard } from "./gallery/ShowcaseCard";

export function TemplateGallerySection() {
  const { locale } = useTranslation();
  const gallery = getLandingTemplates(locale);
  const [activeCategory, setActiveCategory] = useState<LandingTemplate["category"]>("creator");

  const currentTemplate =
    gallery.templates.find((t) => t.category === activeCategory) || gallery.templates[0];

  return (
    <section id="live-demos" className="w-full py-24 px-6 lg:px-12 bg-surface-container-low">
      <div className="max-w-7xl mx-auto flex flex-col items-center">
        <GalleryHeader />
        <CategoryTabs templates={gallery.templates} activeCat={activeCategory} onSelect={setActiveCategory} />
        <div className="mt-8 w-full flex justify-center">
          <ShowcaseCard template={currentTemplate} />
        </div>
      </div>
    </section>
  );
}
