"use client";

import React, { useState } from "react";
import { AdminUserItem, AdminUsersPagination } from "../types/admin.types";
import { AppInput } from "@/shared/ui";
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
}

type UserFilter = "all" | "active" | "suspended" | "admin" | "deletion_requested";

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
}: AdminUsersTabProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<UserFilter>("all");
  const [editingLocationUser, setEditingLocationUser] = useState<AdminUserItem | null>(null);
  const [localUpdatingId, setLocalUpdatingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const runAction = async (userId: string, fn: () => Promise<void> | void) => {
    setActionError(null);
    setLocalUpdatingId(userId);
    try {
      await fn();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "تعذر تنفيذ الإجراء");
    } finally {
      setLocalUpdatingId(null);
    }
  };

  const filtered = users.filter((u) => {
    const matchesSearch =
      u.displayName.toLowerCase().includes(search.toLowerCase()) ||
      u.username.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      (u.location && u.location.toLowerCase().includes(search.toLowerCase()));

    if (!matchesSearch) return false;
    if (filter === "active") return !u.isSuspended;
    if (filter === "suspended") return u.isSuspended;
    if (filter === "admin") return u.role === "ADMIN";
    if (filter === "deletion_requested") return Boolean(u.deletionRequestedAt);
    return true;
  });

  return (
    <div className="space-y-4 font-cairo" dir="rtl">
      {actionError && (
        <div className="p-3 rounded-xl bg-error/10 border border-error/30 text-error text-xs font-semibold">
          {actionError}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30">
        <div className="flex-1 max-w-md">
          <AppInput
            placeholder="ابحث بالاسم، المعرّف، أو البريد الإلكتروني..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            startAdornment={<Search className="w-4 h-4" />}
          />
        </div>

        <div className="flex items-center flex-wrap gap-1.5 p-1 rounded-xl bg-surface-container border border-outline-variant/20 text-xs">
          {(
            [
              { key: "all", label: "الجميع" },
              { key: "active", label: "النشطين" },
              { key: "suspended", label: "الموقوفين" },
              { key: "admin", label: "المدراء" },
              { key: "deletion_requested", label: "طلبات الحذف" },
            ] as const
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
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
              <th className="py-3.5 px-4 font-bold">المستخدم</th>
              <th className="py-3.5 px-4 font-bold">البريد الإلكتروني</th>
              <th className="py-3.5 px-4 font-bold">مكان الإقامة</th>
              <th className="py-3.5 px-4 font-bold">الرتبة</th>
              <th className="py-3.5 px-4 font-bold">الروابط</th>
              <th className="py-3.5 px-4 font-bold">الحالة</th>
              <th className="py-3.5 px-4 font-bold text-end">إجراءات الإدارة</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/20">
            {filtered.map((u) => (
              <AdminUserRow
                key={u.id}
                user={u}
                isUpdating={isUpdatingId === u.id || localUpdatingId === u.id}
                onToggleRole={(id, role) => void runAction(id, () => onToggleRole(id, role))}
                onToggleSuspend={(id, suspended) => void runAction(id, () => onToggleSuspend(id, suspended))}
                onDeleteUser={onDeleteUser ? (id) => void runAction(id, () => onDeleteUser(id)) : undefined}
                onEditLocation={onUpdateLocation ? setEditingLocationUser : undefined}
              />
            ))}
          </tbody>
        </table>
      </div>

      {pagination && (
        <AdminUsersPaginationBar
          pagination={pagination}
          isLoading={isLoadingPage}
          onPageChange={onPageChange}
        />
      )}

      {onUpdateLocation && (
        <AdminEditLocationModal
          isOpen={!!editingLocationUser}
          onClose={() => setEditingLocationUser(null)}
          user={editingLocationUser}
          onSave={onUpdateLocation}
        />
      )}
    </div>
  );
}
