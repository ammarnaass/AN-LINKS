"use client";

import React, { useState } from "react";
import { AdminUserItem, AdminUsersPagination } from "../types/admin.types";
import type { AdminUserStatusFilter } from "../hooks/useAdminConsole";
import { AppInput, ConfirmActionModal } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { Search } from "lucide-react";
import { AdminEditLocationModal } from "./AdminEditLocationModal";
import { AdminUserRow } from "./AdminUserRow";
import { AdminUsersPaginationBar } from "./AdminUsersPaginationBar";

export interface AdminUsersTabProps {
  users: AdminUserItem[];
  onToggleSuspend: (userId: string, currentSuspended: boolean) => Promise<void> | void;
  onToggleRole: (userId: string, currentRole: string) => Promise<void> | void;
  onDeleteUser?: (userId: string) => Promise<void> | void;
  onUpdateLocation?: (userId: string, location: string | null) => Promise<void> | void;
  isUpdatingId?: string | null;
  pagination?: AdminUsersPagination | null;
  isLoadingPage?: boolean;
  onPageChange?: (page: number) => void;
  searchQuery?: string;
  onSearchChange?: (search: string) => void;
  statusFilter?: AdminUserStatusFilter;
  onStatusFilterChange?: (status: AdminUserStatusFilter) => void;
}

export function AdminUsersTab({
  users,
  onToggleSuspend,
  onToggleRole,
  onDeleteUser,
  onUpdateLocation,
  isUpdatingId,
  pagination,
  isLoadingPage,
  onPageChange,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
}: AdminUsersTabProps) {
  const { t, locale, direction } = useTranslation();
  const [localSearch, setLocalSearch] = useState("");
  const [localFilter, setLocalFilter] = useState<AdminUserStatusFilter>("all");
  const [editingLocationUser, setEditingLocationUser] = useState<AdminUserItem | null>(null);
  const [deleteTargetUser, setDeleteTargetUser] = useState<AdminUserItem | null>(null);
  const [localUpdatingId, setLocalUpdatingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const search = searchQuery ?? localSearch;
  const filter = statusFilter ?? localFilter;

  const handleSearch = (val: string) => {
    if (onSearchChange) onSearchChange(val);
    else setLocalSearch(val);
  };

  const handleFilter = (next: AdminUserStatusFilter) => {
    if (onStatusFilterChange) onStatusFilterChange(next);
    else setLocalFilter(next);
  };

  const runAction = async (userId: string, fn: () => Promise<void> | void) => {
    setActionError(null);
    setLocalUpdatingId(userId);
    try {
      await fn();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : t("admin.users.actionFailed"));
    } finally {
      setLocalUpdatingId(null);
    }
  };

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
    <div className={`space-y-4 ${getFontClass(locale)}`} dir={direction}>
      {actionError && (
        <div className="p-3 rounded-xl bg-error/10 border border-error/30 text-error text-xs font-semibold">
          {actionError}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30">
        <div className="flex-1 max-w-md">
          <AppInput
            placeholder={t("admin.users.searchPlaceholder")}
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            startAdornment={<Search className="w-4 h-4" />}
          />
        </div>

        <div className="flex items-center flex-wrap gap-1.5 p-1 rounded-xl bg-surface-container border border-outline-variant/20 text-xs">
          {filterPills.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => handleFilter(f.key)}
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

      <div className="overflow-x-auto rounded-2xl border border-outline-variant/30 bg-surface-container-low">
        <table className="w-full text-start text-xs">
          <thead className="bg-surface-container/80 text-on-surface-variant border-b border-outline-variant/30">
            <tr>
              <th className="py-3.5 px-4 font-bold">{t("admin.users.colUser")}</th>
              <th className="py-3.5 px-4 font-bold">{t("admin.users.colEmail")}</th>
              <th className="py-3.5 px-4 font-bold">{t("admin.users.colLocation")}</th>
              <th className="py-3.5 px-4 font-bold">{t("admin.users.colRole")}</th>
              <th className="py-3.5 px-4 font-bold">{t("admin.users.colLinks")}</th>
              <th className="py-3.5 px-4 font-bold">{t("admin.users.colStatus")}</th>
              <th className="py-3.5 px-4 font-bold text-end">{t("admin.users.colActions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/20">
            {users.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-on-surface-variant text-xs">
                  {t("admin.users.emptySearch")}
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <AdminUserRow
                  key={u.id}
                  user={u}
                  isUpdating={isUpdatingId === u.id || localUpdatingId === u.id}
                  onToggleRole={(id, role) => void runAction(id, () => onToggleRole(id, role))}
                  onToggleSuspend={(id, suspended) => void runAction(id, () => onToggleSuspend(id, suspended))}
                  onDeleteUser={onDeleteUser ? (id) => setDeleteTargetUser(users.find((x) => x.id === id) ?? null) : undefined}
                  onEditLocation={onUpdateLocation ? setEditingLocationUser : undefined}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination && (
        <AdminUsersPaginationBar pagination={pagination} isLoading={isLoadingPage} onPageChange={onPageChange} />
      )}

      {onUpdateLocation && (
        <AdminEditLocationModal
          isOpen={!!editingLocationUser}
          onClose={() => setEditingLocationUser(null)}
          user={editingLocationUser}
          onSave={onUpdateLocation}
        />
      )}

      {onDeleteUser && (
        <ConfirmActionModal
          isOpen={!!deleteTargetUser}
          title={t("admin.users.deleteConfirmTitle").replace("{username}", deleteTargetUser?.username || "")}
          description={t("admin.users.deleteConfirmDesc")}
          confirmLabel={t("admin.users.deleteForeverBtn")}
          isLoading={Boolean(deleteTargetUser && localUpdatingId === deleteTargetUser.id)}
          onClose={() => setDeleteTargetUser(null)}
          onConfirm={async () => {
            if (!deleteTargetUser) return;
            const targetId = deleteTargetUser.id;
            await runAction(targetId, () => onDeleteUser(targetId));
            setDeleteTargetUser(null);
          }}
        />
      )}
    </div>
  );
}
