"use client";

import React, { useEffect, useState } from "react";
import { ShoppingBag, Package, Tag } from "lucide-react";
import { CreatorOrdersStudio } from "./CreatorOrdersStudio";
import { DigitalProductsCard } from "@/features/settings/components/profile/DigitalProductsCard";
import { CreatorCouponsCard } from "@/features/settings/components/profile/CreatorCouponsCard";
import { TaxSettingsCard } from "@/features/settings/components/profile/TaxSettingsCard";

type StoreTab = "orders" | "products" | "coupons";

const TABS: { id: StoreTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "orders", label: "الطلبات والمبيعات", icon: ShoppingBag },
  { id: "products", label: "المنتجات والدورات", icon: Package },
  { id: "coupons", label: "الكوبونات والضرائب", icon: Tag },
];

export function StoreAndOrdersStudio() {
  const [activeTab, setActiveTab] = useState<StoreTab>("orders");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const t = new URLSearchParams(window.location.search).get("tab") as StoreTab | null;
    if (t === "orders" || t === "products" || t === "coupons") {
      setActiveTab(t);
    }
  }, []);

  return (
    <div className="space-y-6" dir="rtl">
      <nav
        aria-label="أقسام المتجر والطلبات"
        className="flex flex-wrap items-center gap-1.5 bg-surface-container-lowest p-1.5 rounded-2xl border border-outline-variant/30"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                isActive
                  ? "bg-surface-container-high text-primary shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {activeTab === "orders" && <CreatorOrdersStudio />}

      {activeTab === "products" && <DigitalProductsCard />}

      {activeTab === "coupons" && (
        <div className="space-y-6">
          <CreatorCouponsCard />
          <TaxSettingsCard />
        </div>
      )}
    </div>
  );
}
