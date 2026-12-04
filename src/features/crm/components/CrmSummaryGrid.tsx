"use client";

import React from "react";
import { Users, Sparkles, Tag, DollarSign } from "lucide-react";
import type { CrmSummaryStats } from "../types/crm.types";

export function CrmSummaryGrid({ summary }: { summary: CrmSummaryStats }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-5">
        <div className="flex items-center justify-between text-xs text-on-surface-variant">
          <span>إجمالي الجمهور الموحد</span>
          <Users className="w-4 h-4 text-primary" />
        </div>
        <p className="text-2xl font-bold text-on-surface mt-2">{summary.totalCustomers.toLocaleString("ar-SA")}</p>
      </div>

      <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-5">
        <div className="flex items-center justify-between text-xs text-on-surface-variant">
          <span>القيمة الدائمة (LTV)</span>
          <DollarSign className="w-4 h-4 text-emerald-400" />
        </div>
        <p className="text-2xl font-bold text-emerald-400 mt-2">{summary.totalLtv.toFixed(2)} ر.س</p>
      </div>

      <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-5">
        <div className="flex items-center justify-between text-xs text-on-surface-variant">
          <span>عملاء VIP</span>
          <Sparkles className="w-4 h-4 text-amber-400" />
        </div>
        <p className="text-2xl font-bold text-on-surface mt-2">{summary.vipCount.toLocaleString("ar-SA")}</p>
      </div>

      <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-5">
        <div className="flex items-center justify-between text-xs text-on-surface-variant">
          <span>عملاء متكررون</span>
          <Tag className="w-4 h-4 text-primary" />
        </div>
        <p className="text-2xl font-bold text-on-surface mt-2">{summary.repeatBuyers.toLocaleString("ar-SA")}</p>
      </div>
    </div>
  );
}
