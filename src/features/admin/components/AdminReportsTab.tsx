"use client";

import React, { useState } from "react";
import { AdminReportItem } from "../types/admin.types";
import { AdminReportsTable } from "./AdminReportsTable";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { AlertTriangle } from "lucide-react";

export interface AdminReportsTabProps {
  reports: AdminReportItem[];
  onUpdateStatus: (reportId: string, status: "RESOLVED" | "DISMISSED") => void;
  isUpdatingId?: string | null;
}

export function AdminReportsTab({
  reports,
  onUpdateStatus,
  isUpdatingId,
}: AdminReportsTabProps) {
  const { t, locale, direction } = useTranslation();
  const [filter, setFilter] = useState<"all" | "PENDING" | "RESOLVED" | "DISMISSED">("all");

  const filtered = reports.filter((r) => {
    if (filter === "all") return true;
    return r.status === filter;
  });

  const pendingCount = reports.filter((r) => r.status === "PENDING").length;

  return (
    <div className={`space-y-4 ${getFontClass(locale)}`} dir={direction}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-amber-400" />
          <div>
            <h3 className="text-base font-bold text-on-surface">{t("admin.reports.title")}</h3>
            <p className="text-xs text-on-surface-variant">{t("admin.reports.subtitle")}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-surface-container border border-outline-variant/20 text-xs">
          {(
            [
              { key: "all", label: t("admin.reports.filterAll") },
              { key: "PENDING", label: t("admin.reports.filterPending").replace("{count}", String(pendingCount)) },
              { key: "RESOLVED", label: t("admin.reports.filterResolved") },
              { key: "DISMISSED", label: t("admin.reports.filterDismissed") },
            ] as const
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                filter === f.key
                  ? "bg-primary text-on-primary shadow-xs"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <AdminReportsTable
        reports={filtered}
        onUpdateStatus={onUpdateStatus}
        isUpdatingId={isUpdatingId}
      />
    </div>
  );
}
