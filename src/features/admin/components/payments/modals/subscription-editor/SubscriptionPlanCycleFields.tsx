"use client";

import React from "react";
import type { AdminSubscriptionPlanItem } from "../../../../types/admin.types";
import type {
  SubscriptionEditorCycle,
  SubscriptionEditorMode,
} from "../../../../types/subscription-editor.types";

export interface SubscriptionPlanCycleFieldsProps {
  planSlug: string;
  onPlanSlugChange: (slug: string) => void;
  cycle: SubscriptionEditorCycle;
  onCycleChange: (cycle: SubscriptionEditorCycle) => void;
  mode: SubscriptionEditorMode;
  paidPlans: AdminSubscriptionPlanItem[];
  isAr: boolean;
}

export function SubscriptionPlanCycleFields({
  planSlug,
  onPlanSlugChange,
  cycle,
  onCycleChange,
  mode,
  paidPlans,
  isAr,
}: SubscriptionPlanCycleFieldsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div>
        <label className="block text-xs font-semibold text-on-surface mb-1">{isAr ? "الباقة" : "Plan"}</label>
        <select value={planSlug} onChange={(e) => onPlanSlugChange(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-outline-variant/40 bg-surface-container text-on-surface text-xs outline-none">
          {paidPlans.map((p) => (
            <option key={p.id} value={p.slug}>{isAr ? p.nameAr : p.nameEn} ({p.slug})</option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-xs font-semibold text-on-surface mb-1">{isAr ? "الدورة" : "Billing Cycle"}</label>
        <select value={cycle} onChange={(e) => onCycleChange(e.target.value as SubscriptionEditorCycle)} className="w-full px-3 py-2.5 rounded-xl border border-outline-variant/40 bg-surface-container text-on-surface text-xs outline-none">
          <option value="MONTHLY">{isAr ? "شهري (30 يوم)" : "Monthly (30d)"}</option>
          <option value="YEARLY">{isAr ? "سنوي (365 يوم)" : "Yearly (365d)"}</option>
          <option value="LIFETIME">{isAr ? "مدى الحياة" : "Lifetime"}</option>
          {mode === "GRANT" && <option value="CUSTOM">{isAr ? "مدة مخصصة بالأيام" : "Custom Days"}</option>}
        </select>
      </div>
    </div>
  );
}
