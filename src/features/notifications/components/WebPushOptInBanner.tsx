"use client";

import React from "react";
import { Bell, X, CheckCircle2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { useWebPushOptIn } from "../hooks/useWebPushOptIn";

export function WebPushOptInBanner() {
  const { t } = useTranslation();
  const {
    visible,
    setVisible,
    enabling,
    enabledDone,
    pushError,
    handleEnable,
  } = useWebPushOptIn();

  if (!visible) return null;

  return (
    <div className="mb-4 p-3.5 rounded-2xl bg-primary/10 border border-primary/25 flex flex-wrap items-center justify-between gap-3 text-xs">
      <div className="space-y-1">
        <div className="flex items-center gap-2.5">
          {enabledDone ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Bell className="w-4 h-4 text-primary" />}
          <span className="font-bold text-on-surface">
            {enabledDone ? t("dashboard.pushEnabledSuccess") : t("dashboard.pushOptInPrompt")}
          </span>
        </div>
        {pushError && <p className="text-[11px] font-semibold text-error">{pushError}</p>}
      </div>
      {!enabledDone && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={enabling}
            onClick={handleEnable}
            className="px-3.5 py-1.5 rounded-xl bg-primary text-on-primary font-bold cursor-pointer"
          >
            {enabling ? t("dashboard.pushEnabling") : t("dashboard.pushEnableBtn")}
          </button>
          <button
            type="button"
            onClick={() => {
              localStorage.setItem("anlinks_push_dismissed", "1");
              setVisible(false);
            }}
            className="p-1 text-on-surface-variant hover:text-on-surface"
            aria-label={t("common.close")}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
