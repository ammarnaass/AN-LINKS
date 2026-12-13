"use client";

import React from "react";
import type { LandingTemplate } from "../../constants/templates-data";

export function CategoryTabs({
  templates,
  activeCat,
  onSelect,
}: {
  templates: LandingTemplate[];
  activeCat: string;
  onSelect: (cat: LandingTemplate["category"]) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 mt-6 p-1.5 bg-surface-container rounded-xl">
      {templates.map((tmpl) => {
        const isActive = activeCat === tmpl.category;
        return (
          <button
            key={tmpl.id}
            type="button"
            onClick={() => onSelect(tmpl.category)}
            className={`px-5 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              isActive
                ? "bg-primary-container text-on-primary-container shadow-sm"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            {tmpl.categoryName}
          </button>
        );
      })}
    </div>
  );
}
