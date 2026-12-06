"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { SettingsTab } from "../types/settings.types";

interface SettingsTabsNavProps {
  activeTab: SettingsTab;
  onSelectTab?: (tab: SettingsTab) => void;
  onChange?: (tab: SettingsTab) => void;
}

export function SettingsTabsNav({ activeTab, onSelectTab, onChange }: SettingsTabsNavProps) {
  const handleSelect = onSelectTab || onChange;
  const { t } = useTranslation();

  const SETTINGS_TABS: { id: SettingsTab; icon: string; label: string; isDanger?: boolean }[] = [
    { id: "profile", icon: "badge", label: t("settings.tabProfile") },
    { id: "subscription", icon: "workspace_premium", label: t("settings.tabSubscription") },
    { id: "payouts", icon: "account_balance_wallet", label: t("settings.tabPayouts") },
    { id: "ai-webhooks", icon: "smart_toy", label: t("settings.tabAiWebhooks") },
    { id: "security", icon: "shield_person", label: t("settings.tabSecurity") },
    { id: "danger", icon: "crisis_alert", label: t("settings.tabDanger"), isDanger: true },
  ];

  return (
    <nav className="flex items-center gap-1.5 overflow-x-auto pb-1 bg-surface-container-lowest p-1.5 rounded-2xl border border-outline-variant/30">
      {SETTINGS_TABS.map((tab) => {
        const isActive = activeTab === tab.id;
        const activeClass = tab.isDanger
          ? "bg-error-container/30 text-error shadow-sm"
          : "bg-surface-container-high text-primary shadow-sm";
        const idleClass = tab.isDanger
          ? "text-error/80 hover:bg-error-container/20"
          : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container";

        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => handleSelect?.(tab.id)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
              isActive ? activeClass : idleClass
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">{tab.icon}</span>
            <span>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
