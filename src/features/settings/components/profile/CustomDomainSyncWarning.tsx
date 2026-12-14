"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";

export function CustomDomainSyncWarning({ visible }: { visible: boolean }) {
  const { t } = useTranslation();
  if (!visible) return null;

  return (
    <div className="p-3.5 rounded-xl text-xs font-medium border bg-amber-500/10 text-amber-500 border-amber-500/25">
      {t("settings.domainSyncPendingWarning")}
    </div>
  );
}
