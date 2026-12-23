"use client";

import React from "react";
import Link from "next/link";
import { BrandLogo } from "@/shared/ui";
import type { LandingTemplate } from "../../constants/templates-data";
import { useTranslation } from "@/shared/i18n";
import { getLandingTemplates } from "../../constants/i18n";

export function ShowcaseCard({ template }: { template: LandingTemplate }) {
  const { locale, direction } = useTranslation();
  const gallery = getLandingTemplates(locale);
  const arrowIcon = direction === "rtl" ? "arrow_back" : "arrow_forward";

  return (
    <div className="w-full max-w-3xl bg-surface-container-high rounded-xl p-6 sm:p-10 shadow-[0_20px_40px_-15px_rgba(0,0,0,0.8)] border border-white/5">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row items-center gap-6 pb-6 border-b border-surface-container-highest">
          <div className="w-24 h-24 rounded-2xl overflow-hidden shadow-lg shrink-0 bg-surface-container-low border border-outline-variant/25 flex items-center justify-center">
            <BrandLogo variant="icon" size="lg" href={null} />
          </div>
          <div className="flex flex-col text-center sm:text-start">
            <div className="flex items-center justify-center sm:justify-start gap-2">
              <h4 className="text-xl font-bold text-on-surface">{template.creatorName}</h4>
              <span className="material-symbols-outlined text-primary text-[20px]">verified</span>
            </div>
            <p className="text-sm text-on-surface-variant mt-1">{template.bio}</p>
            <span className="font-mono text-primary text-xs font-semibold mt-2" dir="ltr">{template.url}</span>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {template.links.map((link, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between p-4 bg-surface-container-lowest rounded-xl hover:bg-surface-container-low transition-colors cursor-pointer border border-white/5"
            >
              <div className="flex items-center gap-3">
                <span className={`material-symbols-outlined ${link.color || "text-primary"} text-[22px]`}>{link.icon}</span>
                <span className="text-sm font-semibold text-on-surface">{link.title}</span>
              </div>
              <span className="material-symbols-outlined text-outline text-[18px]">{arrowIcon}</span>
            </div>
          ))}
        </div>

        <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="text-xs text-on-surface-variant">{gallery.note}</span>
          <Link
            href="/register"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-surface-container-highest text-on-surface hover:text-primary hover:bg-surface-bright text-xs font-bold transition-colors"
          >
            <span>{gallery.cta}</span>
            <span className="material-symbols-outlined text-[16px]">{arrowIcon}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
