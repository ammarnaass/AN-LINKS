"use client";

import React from "react";
import { TrendingUp, ShieldCheck, ShoppingBag } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { FloatingMetricCard } from "../FloatingMetricCard";

export function FloatingMetricCards() {
  const { t } = useTranslation();

  return (
    <>
      {/* Top Right Floating Card: Live Revenue */}
      <FloatingMetricCard
        title={t("dashboard.phoneMetricSalesTitle")}
        value={t("dashboard.phoneMetricSalesValue")}
        delta={t("dashboard.phoneMetricSalesDelta")}
        deltaType="positive"
        icon={<ShoppingBag className="w-4 h-4" />}
        positionClasses="-top-6 -right-6 hidden sm:flex"
      />

      {/* Center Left Floating Card: Link Health */}
      <FloatingMetricCard
        title={t("dashboard.phoneMetricLinksTitle")}
        value={t("dashboard.phoneMetricLinksValue")}
        delta={t("dashboard.phoneMetricLinksDelta")}
        deltaType="positive"
        icon={<ShieldCheck className="w-4 h-4 text-emerald-400" />}
        positionClasses="top-1/3 -left-8 hidden sm:flex"
      />

      {/* Bottom Right Floating Card: Traffic Spark */}
      <FloatingMetricCard
        title={t("dashboard.phoneMetricVisitsTitle")}
        value="+14,280"
        delta="+28.4%"
        deltaType="positive"
        icon={<TrendingUp className="w-4 h-4" />}
        positionClasses="-bottom-6 -right-8 hidden sm:flex"
      />
    </>
  );
}

