"use client";

import type React from "react";
import type { AdminSessionDTO } from "@/features/auth";
import type {
  AdminPlatformSettings,
  AdminReportItem,
  AdminUserItem,
  AdminUsersPagination,
  AdminUsersQuery,
} from "../types/admin.types";

export type AdminUserStatusFilter = NonNullable<AdminUsersQuery["status"]>;
export const SEARCH_DEBOUNCE_MS = 250;
const ADMIN_USERS_PAGE_SIZE = 50;

/** Build paginated, filtered admin users query URL. */
export function buildAdminUsersUrl(page: number, search: string, status: AdminUserStatusFilter) {
  const safePage = Math.max(1, Math.floor(page));
  return `/api/admin/users?page=${safePage}&pageSize=${ADMIN_USERS_PAGE_SIZE}&search=${encodeURIComponent(
    search.trim()
  )}&status=${encodeURIComponent(status)}`;
}
import {
  deleteAdminUserAccount,
  patchAdminPlatformSettings,
  revokeAdminUserSession,
  updateAdminReportStatus,
  updateAdminUserLocation,
  updateAdminUserRole,
  updateAdminUserSuspend,
} from "../services/admin-console.client";

/** Create mutation handlers bound to admin console React state setters. */
export function createAdminConsoleActions(setters: {
  setUsers: React.Dispatch<React.SetStateAction<AdminUserItem[]>>;
  setUsersPagination: React.Dispatch<React.SetStateAction<AdminUsersPagination | null>>;
  setSettings: React.Dispatch<React.SetStateAction<AdminPlatformSettings | null>>;
  setSessions: React.Dispatch<React.SetStateAction<AdminSessionDTO[]>>;
  setReports: React.Dispatch<React.SetStateAction<AdminReportItem[]>>;
}) {
  const { setUsers, setUsersPagination, setSettings, setSessions, setReports } = setters;

  const handleToggleRole = async (userId: string, currentRole: string) => {
    const newRole: "ADMIN" | "USER" = currentRole === "ADMIN" ? "USER" : "ADMIN";
    const { ok, data } = await updateAdminUserRole(userId, newRole);
    if (!ok) throw new Error(data?.error || "Failed to update role");
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u)));
  };

  const handleToggleSuspend = async (userId: string, currentSuspended: boolean) => {
    const newSuspended = !currentSuspended;
    const { ok, data } = await updateAdminUserSuspend(userId, newSuspended);
    if (!ok) throw new Error(data?.error || "Failed to update account status");
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, isSuspended: newSuspended } : u)));
  };

  const handleDeleteUser = async (userId: string) => {
    const { ok, data } = await deleteAdminUserAccount(userId);
    if (!ok) throw new Error(data?.error || "Failed to delete account");
    setUsers((prev) => prev.filter((u) => u.id !== userId));
    setUsersPagination((prev) => (prev ? { ...prev, totalCount: Math.max(0, prev.totalCount - 1) } : prev));
  };

  const handleUpdateUserLocation = async (userId: string, location: string | null) => {
    const { ok, data } = await updateAdminUserLocation(userId, location);
    if (!ok) throw new Error(data?.error || "Failed to update location");
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, location: data.location ?? null } : u)));
  };

  const handleSaveSettings = async (partial: Partial<AdminPlatformSettings>): Promise<boolean> => {
    try {
      const { ok, data } = await patchAdminPlatformSettings(partial);
      if (!ok) return false;
      if (data?.settings) setSettings(data.settings);
      return true;
    } catch {
      return false;
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    const { ok } = await revokeAdminUserSession(sessionId);
    if (!ok) throw new Error("Failed to revoke session");
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
  };

  const handleUpdateReport = async (reportId: string, status: "RESOLVED" | "DISMISSED") => {
    const { ok } = await updateAdminReportStatus(reportId, status);
    if (!ok) throw new Error("Failed to update report");
    setReports((prev) => prev.map((r) => (r.id === reportId ? { ...r, status } : r)));
  };

  return {
    handleToggleRole,
    handleToggleSuspend,
    handleDeleteUser,
    handleUpdateUserLocation,
    handleSaveSettings,
    handleRevokeSession,
    handleUpdateReport,
  };
}
