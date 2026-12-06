"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { ShoppingBag, Package, Tag } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { CreatorOrdersStudio } from "./CreatorOrdersStudio";
import { DigitalProductsCard } from "@/features/settings/components/profile/DigitalProductsCard";
import { CreatorCouponsCard } from "@/features/settings/components/profile/CreatorCouponsCard";
import { TaxSettingsCard } from "@/features/settings/components/profile/TaxSettingsCard";

type StoreTab = "orders" | "products" | "coupons";

const TAB_CONFIG: { id: StoreTab; labelKey: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "orders", labelKey: "store.tabOrders", icon: ShoppingBag },
  { id: "products", labelKey: "store.tabProducts", icon: Package },
  { id: "coupons", labelKey: "store.tabCoupons", icon: Tag },
];

export function StoreAndOrdersStudio() {
  const { t, direction } = useTranslation();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const tabParam = searchParams?.get("tab");
  const initialTab: StoreTab =
    tabParam === "orders" || tabParam === "products" || tabParam === "coupons" ? tabParam : "orders";

  const [activeTab, setActiveTab] = useState<StoreTab>(initialTab);
  const [visitedTabs, setVisitedTabs] = useState<Set<StoreTab>>(() => new Set([initialTab]));

  useEffect(() => {
    const resolvedTab: StoreTab =
      tabParam === "orders" || tabParam === "products" || tabParam === "coupons" ? tabParam : "orders";
    setActiveTab(resolvedTab);
    setVisitedTabs((prev) => (prev.has(resolvedTab) ? prev : new Set(prev).add(resolvedTab)));
  }, [tabParam]);

  const handleSelectTab = (tab: StoreTab) => {
    setActiveTab(tab);
    setVisitedTabs((prev) => (prev.has(tab) ? prev : new Set(prev).add(tab)));
    if (pathname) {
      const nextParams = new URLSearchParams(searchParams?.toString() || "");
      nextParams.set("tab", tab);
      router.replace(`${pathname}?${nextParams.toString()}`, { scroll: false });
    }
  };

  return (
    <div className="space-y-6" dir={direction}>
      <nav
        role="tablist"
        aria-label={t("store.navLabel")}
        className="flex flex-wrap items-center gap-1.5 bg-surface-container-lowest p-1.5 rounded-2xl border border-outline-variant/30"
      >
        {TAB_CONFIG.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleSelectTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                isActive
                  ? "bg-surface-container-high text-primary shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t(tab.labelKey)}</span>
            </button>
          );
        })}
      </nav>

      {visitedTabs.has("orders") && (
        <div className={activeTab === "orders" ? "block" : "hidden"}>
          <CreatorOrdersStudio />
        </div>
      )}

      {visitedTabs.has("products") && (
        <div className={activeTab === "products" ? "block" : "hidden"}>
          <DigitalProductsCard />
        </div>
      )}

      {visitedTabs.has("coupons") && (
        <div className={activeTab === "coupons" ? "block space-y-6" : "hidden"}>
          <CreatorCouponsCard />
          <TaxSettingsCard />
        </div>
      )}
    </div>
  );
}
