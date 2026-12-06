"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";

export function CrmPageHeader() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-2xl font-bold text-on-surface">{t("dashboard.crmTitle")}</h1>
      <p className="text-sm text-on-surface-variant">{t("dashboard.crmSubtitle")}</p>
    </div>
  );
}
