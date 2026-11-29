"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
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

export default function SettingsPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get("tab");
      if (tabParam === "newsletter") {
        router.replace("/dashboard/newsletter");
        return;
      }
      if (
        tabParam &&
        ["profile", "subscription", "payouts", "ai-webhooks", "security", "danger"].includes(tabParam)
      ) {
        setActiveTab(tabParam as SettingsTab);
      }
    }
  }, [router]);

  return (
    <div className="space-y-8 max-w-7xl mx-auto w-full">
      <SettingsHeader />

      <SettingsTabsNav activeTab={activeTab} onSelectTab={setActiveTab} />

      <main>
        {activeTab === "profile" && <ProfileTab />}
        {activeTab === "subscription" && <SubscriptionTab />}
        {activeTab === "payouts" && <PayoutsTab />}
        {activeTab === "ai-webhooks" && <AiAndWebhooksTab />}
        {activeTab === "security" && <SecurityTab />}
        {activeTab === "danger" && <DangerZoneTab />}
      </main>
    </div>
  );
}
