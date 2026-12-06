"use client";

import React, { useState } from "react";
import { Download, Search, Trash2, ToggleLeft, ToggleRight } from "lucide-react";
import { AppCard, AppButton, AppBadge } from "@/shared/ui";
import { toIntlLocale, useTranslation } from "@/shared/i18n";

export interface AdminSubscriberItem {
  id: string;
  email: string;
  name: string | null;
  creatorId: string;
  status: string;
  createdAt: string;
}

export function AdminSubscribersDirectory({
  subscribers,
  onDelete,
  onToggleStatus,
  hasMore,
  onLoadMore,
  isLoadingMore,
}: {
  subscribers: AdminSubscriberItem[];
  onDelete: (id: string) => void;
  onToggleStatus: (id: string, currentStatus: string) => void;
  hasMore?: boolean;
  onLoadMore?: () => void;
  isLoadingMore?: boolean;
}) {
  const { t, locale } = useTranslation();
  const intlLocale = toIntlLocale(locale);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "UNSUBSCRIBED">("ALL");

  const filtered = subscribers.filter((s) => {
    const matchSearch =
      s.email.toLowerCase().includes(search.toLowerCase()) ||
      (s.name && s.name.toLowerCase().includes(search.toLowerCase()));
    const matchStatus = statusFilter === "ALL" ? true : s.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const exportCsv = () => {
    const safeCell = (val: unknown) => {
      const s = String(val ?? "");
      const guarded = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return `"${guarded.replace(/"/g, '""')}"`;
    };
    const headers = "ID,Email,Name,CreatorId,Status,CreatedAt\n";
    const rows = filtered
      .map((s) => [s.id, s.email, s.name || "", s.creatorId, s.status, s.createdAt].map(safeCell).join(","))
      .join("\n");
    const blob = new Blob(["\uFEFF" + headers + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `platform_subscribers_${Date.now()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <AppCard className="p-6 space-y-4 border-outline-variant/30 bg-surface-container-low">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline-variant/20 pb-4">
        <div>
          <h3 className="text-sm font-bold text-on-surface">{t("admin.newsletter.dirTitle")}</h3>
          <p className="text-xs text-on-surface-variant">{t("admin.newsletter.dirSubtitle")}</p>
        </div>
        <AppButton variant="outline" size="sm" onClick={exportCsv} leftIcon={<Download className="w-3.5 h-3.5" />}>
          {t("admin.newsletter.exportCsvBtn").replace("{count}", String(filtered.length))}
        </AppButton>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-on-surface-variant absolute start-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("admin.newsletter.searchPlaceholder")}
            className="w-full bg-surface-container ps-9 pe-3 py-1.5 rounded-xl border border-outline-variant/30 text-xs text-on-surface outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "UNSUBSCRIBED")}
          className="bg-surface-container px-3 py-1.5 rounded-xl border border-outline-variant/30 text-xs text-on-surface outline-none"
        >
          <option value="ALL">{t("admin.newsletter.filterAll")}</option>
          <option value="ACTIVE">{t("admin.newsletter.filterActive")}</option>
          <option value="UNSUBSCRIBED">{t("admin.newsletter.filterUnsub")}</option>
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-start text-xs">
          <thead>
            <tr className="border-b border-outline-variant/20 text-on-surface-variant">
              <th className="py-2.5 px-3">{t("admin.newsletter.colEmail")}</th>
              <th className="py-2.5 px-3">{t("admin.newsletter.colName")}</th>
              <th className="py-2.5 px-3">{t("admin.newsletter.colJoined")}</th>
              <th className="py-2.5 px-3">{t("admin.newsletter.colStatus")}</th>
              <th className="py-2.5 px-3 text-center">{t("admin.newsletter.colActions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/10 text-on-surface">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-6 text-center text-on-surface-variant">{t("admin.newsletter.emptySearch")}</td>
              </tr>
            ) : (
              filtered.map((s) => (
                <tr key={s.id} className="hover:bg-surface-container/50">
                  <td className="py-2 px-3 font-mono text-end" dir="ltr">{s.email}</td>
                  <td className="py-2 px-3">{s.name || "-"}</td>
                  <td className="py-2 px-3 text-on-surface-variant font-mono">
                    {new Date(s.createdAt).toLocaleDateString(intlLocale)}
                  </td>
                  <td className="py-2 px-3">
                    <AppBadge variant={s.status === "ACTIVE" ? "success" : "neutral"}>
                      {s.status === "ACTIVE" ? t("admin.newsletter.statusActive") : t("admin.newsletter.statusUnsub")}
                    </AppBadge>
                  </td>
                  <td className="py-2 px-3 text-center">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleStatus(s.id, s.status)}
                        className="p-1 rounded text-on-surface-variant hover:text-primary cursor-pointer"
                        title={t("admin.newsletter.toggleTitle")}
                      >
                        {s.status === "ACTIVE" ? <ToggleRight className="w-4 h-4 text-emerald-400" /> : <ToggleLeft className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(s.id)}
                        className="p-1 rounded text-error/80 hover:text-error cursor-pointer"
                        title={t("common.delete")}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {hasMore && onLoadMore && (
        <div className="pt-2 flex justify-center">
          <AppButton type="button" variant="outline" size="sm" disabled={isLoadingMore} onClick={onLoadMore}>
            {isLoadingMore ? t("common.loading") : t("admin.newsletter.loadMore")}
          </AppButton>
        </div>
      )}
    </AppCard>
  );
}
