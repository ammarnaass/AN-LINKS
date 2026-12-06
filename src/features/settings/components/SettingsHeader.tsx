"use client";

import React from "react";
import Link from "next/link";
import { ShoppingBag, Mail } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

export function SettingsHeader() {
  const { t } = useTranslation();

  return (
    <section className="relative bg-surface-container-low rounded-2xl p-6 lg:p-8 overflow-hidden shadow-xl border border-outline-variant/30">
      <div className="absolute -top-24 -start-24 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -end-24 w-80 h-80 bg-secondary/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full bg-primary/15 text-primary text-xs font-bold">
              {t("settings.headerBadge")}
            </span>
            <span className="text-on-surface-variant text-xs font-mono">
              {t("settings.headerSecurityNote")}
            </span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold text-on-surface tracking-tight">
            {t("settings.headerTitle")}
          </h1>
          <p className="text-xs lg:text-sm text-on-surface-variant">
            {t("settings.headerSubtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <Link
            href="/dashboard/orders?tab=products"
            className="px-4 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface text-xs font-bold hover:bg-surface-container-high transition flex items-center gap-1.5"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-primary" />
            <span>{t("settings.headerStoreBtn")}</span>
          </Link>
          <Link
            href="/dashboard/newsletter"
            className="px-4 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface text-xs font-bold hover:bg-surface-container-high transition flex items-center gap-1.5"
          >
            <Mail className="w-3.5 h-3.5 text-primary" />
            <span>{t("settings.headerNewsletterBtn")}</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
