"use client";

import React from "react";
import { AppInput } from "@/shared/ui";
import { Search } from "lucide-react";
import type { AdminUserStatusFilter } from "../hooks/useAdminConsole";

export function AdminUsersFilterBar({
  search,
  onSearch,
  filter,
  onFilter,
  t,
}: {
  search: string;
  onSearch: (val: string) => void;
  filter: AdminUserStatusFilter;
  onFilter: (next: AdminUserStatusFilter) => void;
  t: (key: string) => string;
}) {
  const filterPills: ReadonlyArray<{ key: AdminUserStatusFilter; label: string }> = [
    { key: "all", label: t("admin.users.filterAll") },
    { key: "active", label: t("admin.users.filterActive") },
    { key: "suspended", label: t("admin.users.filterSuspended") },
    { key: "admin", label: t("admin.users.filterAdmin") },
    { key: "pro", label: t("admin.users.filterPro") },
    { key: "deletion_requested", label: t("admin.users.filterDeletion") },
    { key: "deleted", label: t("admin.users.filterDeleted") },
  ];

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30">
      <div className="flex-1 max-w-md">
        <AppInput
          placeholder={t("admin.users.searchPlaceholder")}
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          startAdornment={<Search className="w-4 h-4" />}
        />
      </div>

      <div className="flex items-center flex-wrap gap-1.5 p-1 rounded-xl bg-surface-container border border-outline-variant/20 text-xs">
        {filterPills.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => onFilter(f.key)}
            className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
              filter === f.key ? "bg-primary text-on-primary shadow-xs" : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>
    </div>
  );
}
