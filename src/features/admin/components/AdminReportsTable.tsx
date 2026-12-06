"use client";

import React from "react";
import { AdminReportItem } from "../types/admin.types";
import { AppBadge, AppButton } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { CheckCircle2, XCircle } from "lucide-react";

export interface AdminReportsTableProps {
  reports: AdminReportItem[];
  onUpdateStatus: (reportId: string, status: "RESOLVED" | "DISMISSED") => void;
  isUpdatingId?: string | null;
}

export function AdminReportsTable({
  reports,
  onUpdateStatus,
  isUpdatingId,
}: AdminReportsTableProps) {
  const { t, locale, direction } = useTranslation();
  const fontClass = getFontClass(locale);

  if (reports.length === 0) {
    return (
      <div className={`p-8 text-center text-sm text-on-surface-variant ${fontClass}`} dir={direction}>
        {t("admin.reports.empty")}
      </div>
    );
  }

  return (
    <div className={`overflow-x-auto w-full ${fontClass}`} dir={direction}>
      <table className="w-full min-w-[640px] text-start text-xs">
        <thead className="bg-surface-container/60 text-on-surface-variant border-b border-outline-variant/30">
          <tr>
            <th className="py-3 px-4 font-bold">{t("admin.reports.colAccount")}</th>
            <th className="py-3 px-4 font-bold">{t("admin.reports.colReason")}</th>
            <th className="py-3 px-4 font-bold">{t("admin.reports.colDetails")}</th>
            <th className="py-3 px-4 font-bold">{t("admin.reports.colStatus")}</th>
            <th className="py-3 px-4 font-bold text-end">{t("admin.reports.colActions")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant/20">
          {reports.map((r) => (
            <tr key={r.id} className="hover:bg-surface-container/30 transition-colors">
              <td className="py-3 px-4 font-bold text-primary" dir="ltr">
                @{r.username}
              </td>
              <td className="py-3 px-4 font-semibold text-on-surface">
                {r.reason}
              </td>
              <td className="py-3 px-4 text-on-surface-variant max-w-[280px] truncate" title={r.details || ""}>
                {r.details || "—"}
              </td>
              <td className="py-3 px-4">
                {r.status === "PENDING" ? (
                  <AppBadge variant="warning" size="sm" dot>{t("admin.reports.statusPending")}</AppBadge>
                ) : r.status === "RESOLVED" ? (
                  <AppBadge variant="success" size="sm">{t("admin.reports.statusResolved")}</AppBadge>
                ) : (
                  <AppBadge variant="neutral" size="sm">{t("admin.reports.statusDismissed")}</AppBadge>
                )}
              </td>
              <td className="py-3 px-4 text-end">
                {r.status === "PENDING" && (
                  <div className="flex items-center gap-1.5 justify-end">
                    <AppButton
                      variant="primary"
                      size="sm"
                      isLoading={isUpdatingId === r.id}
                      onClick={() => onUpdateStatus(r.id, "RESOLVED")}
                      leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                    >
                      {t("admin.reports.resolveBtn")}
                    </AppButton>
                    <AppButton
                      variant="ghost"
                      size="sm"
                      isLoading={isUpdatingId === r.id}
                      onClick={() => onUpdateStatus(r.id, "DISMISSED")}
                      leftIcon={<XCircle className="w-3.5 h-3.5" />}
                    >
                      {t("admin.reports.dismissBtn")}
                    </AppButton>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
