"use client";

import React, { useState } from "react";
import { AdminUserItem, AdminUsersPagination, AdminUserSubscriptionSummary } from "../types/admin.types";
import type { AdminUserStatusFilter } from "../hooks/useAdminConsole";
import { useAdminSubscriptionCatalog } from "../hooks/financials/useAdminSubscribers";
import { ConfirmActionModal } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { AdminEditLocationModal } from "./AdminEditLocationModal";
import { AdminUserRow } from "./AdminUserRow";
import { AdminUsersPaginationBar } from "./AdminUsersPaginationBar";
import { AdminUsersFilterBar } from "./AdminUsersFilterBar";
import { UserSubscriptionEditorModal } from "./payments/modals/UserSubscriptionEditorModal";

export interface AdminUsersTabProps {
  users: AdminUserItem[];
  onToggleSuspend: (userId: string, currentSuspended: boolean) => Promise<void> | void;
  onToggleRole: (userId: string, currentRole: string) => Promise<void> | void;
  onDeleteUser?: (userId: string) => Promise<void> | void;
  onUpdateLocation?: (userId: string, location: string | null) => Promise<void> | void;
  onSubscriptionUpdated?: (userId: string, nextSub: AdminUserSubscriptionSummary) => void;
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
  onSubscriptionUpdated,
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
  const [subTargetUser, setSubTargetUser] = useState<AdminUserItem | null>(null);
  const { plans: catalogPlans, currencies: catalogCurrencies, ensureLoaded } = useAdminSubscriptionCatalog();
  const [localUpdatingId, setLocalUpdatingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const openManageSubscription = async (user: AdminUserItem) => {
    setSubTargetUser(user);
    await ensureLoaded();
  };

  const search = searchQuery ?? localSearch;
  const filter = statusFilter ?? localFilter;
  const handleSearch = (val: string) => (onSearchChange ? onSearchChange(val) : setLocalSearch(val));
  const handleFilter = (next: AdminUserStatusFilter) => (onStatusFilterChange ? onStatusFilterChange(next) : setLocalFilter(next));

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

  return (
    <div className={`space-y-4 ${getFontClass(locale)}`} dir={direction}>
      {actionError && (
        <div className="p-3 rounded-xl bg-error/10 border border-error/30 text-error text-xs font-semibold">
          {actionError}
        </div>
      )}

      <AdminUsersFilterBar search={search} onSearch={handleSearch} filter={filter} onFilter={handleFilter} t={t} />

      <div className="overflow-x-auto rounded-2xl border border-outline-variant/30 bg-surface-container-low">
        <table className="w-full text-start text-xs">
          <thead className="bg-surface-container/80 text-on-surface-variant border-b border-outline-variant/30">
            <tr>
              <th className="py-3.5 px-4 font-bold">{t("admin.users.colUser")}</th>
              <th className="py-3.5 px-4 font-bold">{t("admin.users.colEmail")}</th>
              <th className="py-3.5 px-4 font-bold">{t("admin.users.colLocation")}</th>
              <th className="py-3.5 px-4 font-bold">{t("admin.users.colRole")}</th>
              <th className="py-3.5 px-4 font-bold">{t("admin.users.colLinks")}</th>
              <th className="py-3.5 px-4 font-bold">{locale === "ar" ? "الباقة" : "Plan"}</th>
              <th className="py-3.5 px-4 font-bold">{t("admin.users.colStatus")}</th>
              <th className="py-3.5 px-4 font-bold text-end">{t("admin.users.colActions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/20">
            {users.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-on-surface-variant text-xs">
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
                  onManageSubscription={(usr) => void openManageSubscription(usr)}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination && <AdminUsersPaginationBar pagination={pagination} isLoading={isLoadingPage} onPageChange={onPageChange} />}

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
      <UserSubscriptionEditorModal
        isOpen={Boolean(subTargetUser)}
        target={
          subTargetUser
            ? {
              userId: subTargetUser.id,
              username: subTargetUser.username,
              displayName: subTargetUser.displayName,
              email: subTargetUser.email,
              subscription: subTargetUser.subscription,
            }
            : null
        }
        plans={catalogPlans}
        currencies={catalogCurrencies}
        onClose={() => setSubTargetUser(null)}
        onUpdated={(userId, nextSub) => {
          setSubTargetUser((prev) => (prev && prev.id === userId ? { ...prev, subscription: nextSub } : prev));
          onSubscriptionUpdated?.(userId, nextSub);
        }}
      />
    </div>
  );
}
