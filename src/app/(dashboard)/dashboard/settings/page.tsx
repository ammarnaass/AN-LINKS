"use client";

import React, { Suspense, useState, useEffect } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import {
  SettingsTab,
  SettingsHeader,
  SettingsTabsNav,
  ProfileTab,
  SubscriptionTab,
  PayoutsTab,
  AiAndWebhooksTab,
  SecurityTab,
  DangerZoneTab,
} from "@/features/settings";

const VALID_TABS: SettingsTab[] = ["profile", "subscription", "payouts", "ai-webhooks", "security", "danger"];

function SettingsContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tabParam = searchParams?.get("tab");

  const resolvedTab: SettingsTab =
    tabParam && VALID_TABS.includes(tabParam as SettingsTab) ? (tabParam as SettingsTab) : "profile";
  const [activeTab, setActiveTab] = useState<SettingsTab>(resolvedTab);

  useEffect(() => {
    if (tabParam === "newsletter") {
      router.replace("/dashboard/newsletter");
      return;
    }
    if (tabParam && VALID_TABS.includes(tabParam as SettingsTab)) {
      setActiveTab(tabParam as SettingsTab);
    }
  }, [tabParam, router]);

  const handleSelectTab = (tab: SettingsTab) => {
    setActiveTab(tab);
    if (pathname) {
      const next = new URLSearchParams(searchParams?.toString() || "");
      next.set("tab", tab);
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto w-full">
      <SettingsHeader />

      <SettingsTabsNav activeTab={activeTab} onSelectTab={handleSelectTab} />

      <div className="space-y-6">
        {activeTab === "profile" && <ProfileTab />}
        {activeTab === "subscription" && <SubscriptionTab />}
        {activeTab === "payouts" && <PayoutsTab />}
        {activeTab === "ai-webhooks" && <AiAndWebhooksTab />}
        {activeTab === "security" && <SecurityTab />}
        {activeTab === "danger" && <DangerZoneTab />}
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="h-64 rounded-2xl bg-surface-container-low animate-pulse" />}>
      <SettingsContent />
    </Suspense>
  );
}
