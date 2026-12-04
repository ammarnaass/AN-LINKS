"use client";

import React from "react";
import Link from "next/link";
import { AlertCircle, Home } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

export default function NotFound() {
  const { direction, t } = useTranslation();

  return (
    <div
      className="min-h-screen flex items-center justify-center bg-surface text-on-surface px-4"
      dir={direction}
    >
      <div className="max-w-md w-full text-center space-y-6 bg-surface-container p-8 rounded-3xl border border-outline-variant/30 shadow-2xl">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-error/15 text-error flex items-center justify-center">
          <AlertCircle className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-on-surface">{t("notFound.title")}</h1>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            {t("notFound.description")}
          </p>
        </div>

        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-primary text-on-primary hover:brightness-110 transition"
          >
            <Home className="w-4 h-4" />
            <span>{t("common.backToHome")}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
