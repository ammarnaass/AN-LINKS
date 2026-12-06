"use client";

import React from "react";
import { useTranslation, getFontClass } from "@/shared/i18n";
import { LandingHeader } from "./LandingHeader";
import { LandingFooter } from "./LandingFooter";

interface LegalPageShellProps {
  badgeIcon: React.ReactNode;
  badgeText: string;
  badgeToneClass?: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export function LegalPageShell({
  badgeIcon,
  badgeText,
  badgeToneClass = "bg-primary/10 text-primary",
  title,
  subtitle,
  children,
}: LegalPageShellProps) {
  const { direction, locale } = useTranslation();
  const fontClass = getFontClass(locale);

  return (
    <div className={`min-h-screen flex flex-col bg-surface text-on-surface ${fontClass}`} dir={direction}>
      <LandingHeader />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-8 pt-28 pb-12 space-y-10">
        <div className="text-center space-y-3 pb-8 border-b border-outline-variant/30">
          <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold ${badgeToneClass}`}>
            {badgeIcon}
            <span>{badgeText}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-on-surface tracking-tight">
            {title}
          </h1>
          <p className="text-sm text-on-surface-variant max-w-2xl mx-auto">
            {subtitle}
          </p>
        </div>

        {children}
      </main>

      <LandingFooter />
    </div>
  );
}
