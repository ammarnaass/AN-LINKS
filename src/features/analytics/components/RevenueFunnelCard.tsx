"use client";

import React from "react";
import { DollarSign, TrendingUp, ShoppingBag, Compass } from "lucide-react";
import type { CreatorRevenueFunnel } from "../services/revenue-analytics.service";

interface RevenueFunnelCardProps {
  funnel?: CreatorRevenueFunnel;
}

export function RevenueFunnelCard({ funnel }: RevenueFunnelCardProps) {
  if (!funnel) return null;
  const curr = funnel.primaryCurrency || "SAR";

  return (
    <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-6 space-y-5" dir="rtl">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-on-surface">قمع الإيرادات وإسناد UTM</h3>
          <p className="text-xs text-on-surface-variant mt-0.5">
            أداء المبيعات الحية (بدون الطلبات التجريبية) ومصادر الشراء الفعلية خلال الفترة المحددة.
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 text-xs font-bold">
          تحويل الشراء: {funnel.conversionRatePct}%
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-surface p-4 border border-outline-variant/20">
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span>إجمالي المبيعات الحية</span>
            <DollarSign className="w-4 h-4 text-primary" />
          </div>
          <p className="text-xl font-bold text-on-surface mt-1.5">{funnel.grossRevenue.toFixed(2)} {curr}</p>
        </div>

        <div className="rounded-xl bg-surface p-4 border border-outline-variant/20">
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span>صافي أرباحك</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-xl font-bold text-emerald-400 mt-1.5">{funnel.netRevenue.toFixed(2)} {curr}</p>
        </div>

        <div className="rounded-xl bg-surface p-4 border border-outline-variant/20">
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span>الطلبات المدفوعة</span>
            <ShoppingBag className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-xl font-bold text-on-surface mt-1.5">{funnel.paidOrdersCount.toLocaleString("ar-SA")}</p>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-on-surface-variant">
          <Compass className="w-3.5 h-3.5 text-primary" />
          <span>توزيع المبيعات حسب مصدر الحملة (UTM Source)</span>
        </div>
        {funnel.utmBreakdown.length === 0 ? (
          <p className="text-xs text-on-surface-variant py-2">
            لا توجد طلبات مدفوعة مسجلة في هذه الفترة بعد. شارك رابطك مع <code dir="ltr">?utm_source=instagram</code> لتتبع حملاتك بدقة.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {funnel.utmBreakdown.map((item) => (
              <div
                key={item.source}
                className="flex items-center justify-between rounded-xl bg-surface px-3.5 py-2.5 border border-outline-variant/20 text-xs"
              >
                <span className="font-semibold text-on-surface" dir="ltr">{item.source}</span>
                <span className="text-emerald-400 font-bold">
                  {item.revenue.toFixed(2)} {curr} ({item.orders})
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
