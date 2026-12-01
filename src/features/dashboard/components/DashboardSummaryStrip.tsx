"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, Mail, ShoppingBag, Sparkles, Webhook, CheckCircle2 } from "lucide-react";
import type { DashboardSummaryData } from "../server/dashboard-summary.service";

interface DashboardSummaryStripProps {
  onServicesCount?: (count: number) => void;
  refreshTrigger?: number;
}

export function DashboardSummaryStrip({ onServicesCount, refreshTrigger = 0 }: DashboardSummaryStripProps) {
  const [summary, setSummary] = useState<DashboardSummaryData | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadFailed(false);
    fetch("/api/dashboard/summary")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active) return;
        if (!json?.success || !json.summary) {
          setLoadFailed(true);
          return;
        }
        setSummary(json.summary);
        onServicesCount?.(json.summary.activeServicesCount ?? 0);
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      });
    return () => {
      active = false;
    };
  }, [onServicesCount, refreshTrigger]);

  return (
    <div className="space-y-1.5">
      {loadFailed && !summary && (
        <p className="text-[11px] text-amber-400 font-semibold">
          تعذر تحميل ملخص الإحصائيات الفورية حالياً.
        </p>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <Link
        href="/dashboard/orders"
        className="p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant/30 hover:border-primary/40 transition flex items-center gap-3"
      >
        <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
          <ShoppingBag className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <span className="text-[11px] text-on-surface-variant block">صافي المبيعات (30 يوم)</span>
          <strong className="text-sm font-black font-mono text-on-surface">
            {summary
              ? `${summary.netRevenue30d.toLocaleString("ar-SA")} ${summary.primaryCurrency || "SAR"}${(summary.currencyCount ?? 1) > 1 ? "+" : ""}`
              : "—"}
          </strong>
        </div>
      </Link>

      <Link
        href="/dashboard/bookings"
        className="p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant/30 hover:border-primary/40 transition flex items-center gap-3"
      >
        <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0">
          <Calendar className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <span className="text-[11px] text-on-surface-variant block">مواعيد قادمة</span>
          <strong className="text-sm font-black font-mono text-on-surface truncate block">
            {summary
              ? summary.nextClientName
                ? `${summary.upcomingBookings} (${summary.nextClientName})`
                : `${summary.upcomingBookings}`
              : "—"}
          </strong>
        </div>
      </Link>

      <Link
        href="/dashboard/newsletter"
        className="p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant/30 hover:border-primary/40 transition flex items-center gap-3"
      >
        <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
          <Mail className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <span className="text-[11px] text-on-surface-variant block">مشتركو النشرة</span>
          <strong className="text-sm font-black font-mono text-on-surface">
            {summary ? summary.activeSubscribers.toLocaleString("ar-SA") : "—"}
          </strong>
        </div>
      </Link>

      <Link
        href="/dashboard/settings?tab=ai-webhooks"
        className="p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant/30 hover:border-primary/40 transition flex items-center gap-3"
      >
        <div className="w-9 h-9 rounded-xl bg-secondary/15 text-secondary flex items-center justify-center shrink-0">
          <Sparkles className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <span className="text-[11px] text-on-surface-variant block">الأتمتة والذكاء</span>
          <div className="flex items-center gap-2 text-xs font-bold font-mono text-on-surface">
            <span>{summary ? `${summary.aiGenerations} توليد` : "—"}</span>
            {summary?.webhookConfigured && (
              <span className="text-emerald-400 flex items-center gap-0.5 text-[10px]">
                <Webhook className="w-3 h-3" />
                <CheckCircle2 className="w-3 h-3" />
              </span>
            )}
          </div>
        </div>
      </Link>
      </div>
    </div>
  );
}
