"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import { getFontClass, useTranslation } from "@/shared/i18n";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t, direction, locale } = useTranslation();

  useEffect(() => {
    console.error("Dashboard route error:", error);
  }, [error]);

  return (
    <div className={`py-12 px-4 flex items-center justify-center ${getFontClass(locale)}`} dir={direction}>
      <div className="max-w-md w-full rounded-3xl bg-surface-container-low border border-error/30 p-6 text-center space-y-4 shadow-xl">
        <div className="w-12 h-12 rounded-2xl bg-error/15 text-error mx-auto flex items-center justify-center">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h2 className="text-base font-black text-on-surface">{t("dashboard.errorTitle")}</h2>
          <p className="text-xs text-on-surface-variant">{t("dashboard.errorDesc")}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t("dashboard.retry")}</span>
          </button>
          <Link
            href="/dashboard"
            className="px-4 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Home className="w-3.5 h-3.5" />
            <span>{t("dashboard.home")}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
