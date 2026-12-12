"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  AdminTabKey,
  AdminAnalyticsData,
  AdminPlatformSettings,
  AdminReportItem,
  AdminUserItem,
  AdminUsersPagination,
  AdminUsersQuery,
} from "../types/admin.types";
import { AdminSessionDTO } from "@/features/auth";
import {
  deleteAdminUserAccount,
  fetchAdminDashboardBundle,
  fetchAdminUsersPage,
  patchAdminPlatformSettings,
  revokeAdminUserSession,
  updateAdminReportStatus,
  updateAdminUserLocation,
  updateAdminUserRole,
  updateAdminUserSuspend,
} from "../services/admin-console.client";

export type AdminUserStatusFilter = NonNullable<AdminUsersQuery["status"]>;

const ADMIN_USERS_PAGE_SIZE = 50;
const SEARCH_DEBOUNCE_MS = 250;

function buildUsersUrl(page: number, search: string, status: AdminUserStatusFilter) {
  const safePage = Math.max(1, Math.floor(page));
  return `/api/admin/users?page=${safePage}&pageSize=${ADMIN_USERS_PAGE_SIZE}&search=${encodeURIComponent(
    search.trim()
  )}&status=${encodeURIComponent(status)}`;
}

export function useAdminConsole() {
  const [activeTab, setActiveTab] = useState<AdminTabKey>("analytics");
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);

  const [analytics, setAnalytics] = useState<AdminAnalyticsData | null>(null);
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [usersPagination, setUsersPagination] = useState<AdminUsersPagination | null>(null);
  const [userSearch, setUserSearchState] = useState("");
  const [userStatus, setUserStatusState] = useState<AdminUserStatusFilter>("all");
  const usersPageRef = useRef<number>(1);
  const userSearchRef = useRef<string>("");
  const userStatusRef = useRef<AdminUserStatusFilter>("all");
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [sessions, setSessions] = useState<AdminSessionDTO[]>([]);
  const [settings, setSettings] = useState<AdminPlatformSettings | null>(null);
  const [reports, setReports] = useState<AdminReportItem[]>([]);
  const [linksCount, setLinksCount] = useState<number>(0);

  const loadAllData = useCallback(async () => {
    setIsLoading(true);
    try {
      const currentUsersPage = usersPageRef.current;
      const usersUrl = buildUsersUrl(currentUsersPage, userSearchRef.current, userStatusRef.current);
      const {
        analytics: nextAnalytics,
        usersData: uRes,
        sessions: nextSessions,
        settings: nextSettings,
        reports: nextReports,
        linksTotal,
      } = await fetchAdminDashboardBundle(usersUrl);

      if (nextAnalytics) setAnalytics(nextAnalytics);
      if (uRes?.users) setUsers(uRes.users);
      if (uRes?.pagination) {
        setUsersPagination(uRes.pagination);
        usersPageRef.current = uRes.pagination.page ?? currentUsersPage;
      }
      if (nextSessions) setSessions(nextSessions);
      if (nextSettings) setSettings(nextSettings);
      if (nextReports) setReports(nextReports);
      if (linksTotal !== undefined) setLinksCount(linksTotal);
      else if (nextAnalytics?.totalLinks !== undefined) setLinksCount(nextAnalytics.totalLinks);
    } catch (err) {
      console.error("Admin data load error:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchUsers = useCallback(
    async (page: number, search: string, status: AdminUserStatusFilter) => {
      const safePage = Math.max(1, Math.floor(page));
      setIsLoadingUsers(true);
      try {
        const { ok, data } = await fetchAdminUsersPage(buildUsersUrl(safePage, search, status));
        if (!ok) return;
        if (data?.users) setUsers(data.users);
        if (data?.pagination) {
          setUsersPagination(data.pagination);
          usersPageRef.current = data.pagination.page ?? safePage;
        } else {
          usersPageRef.current = safePage;
        }
      } catch (err) {
        console.error("Admin users page load error:", err);
      } finally {
        setIsLoadingUsers(false);
      }
    },
    []
  );

  const loadUsersPage = useCallback(
    (page: number) => fetchUsers(page, userSearchRef.current, userStatusRef.current),
    [fetchUsers]
  );

  const setUserSearch = useCallback(
    (nextSearch: string) => {
      setUserSearchState(nextSearch);
      userSearchRef.current = nextSearch;
      usersPageRef.current = 1;
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
      searchTimerRef.current = setTimeout(() => {
        void fetchUsers(1, nextSearch, userStatusRef.current);
      }, SEARCH_DEBOUNCE_MS);
    },
    [fetchUsers]
  );

  const setUserStatus = useCallback(
    (nextStatus: AdminUserStatusFilter) => {
      setUserStatusState(nextStatus);
      userStatusRef.current = nextStatus;
      usersPageRef.current = 1;
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
      void fetchUsers(1, userSearchRef.current, nextStatus);
    },
    [fetchUsers]
  );

  useEffect(() => {
    loadAllData();
    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, [loadAllData]);

  const handleToggleRole = async (userId: string, currentRole: string) => {
    const newRole: "ADMIN" | "USER" = currentRole === "ADMIN" ? "USER" : "ADMIN";
    const { ok, data } = await updateAdminUserRole(userId, newRole);
    if (!ok) {
      throw new Error(data?.error || "Failed to update role");
    }
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u)));
  };

  const handleToggleSuspend = async (userId: string, currentSuspended: boolean) => {
    const newSuspended = !currentSuspended;
    const { ok, data } = await updateAdminUserSuspend(userId, newSuspended);
    if (!ok) {
      throw new Error(data?.error || "Failed to update account status");
    }
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, isSuspended: newSuspended } : u)));
  };

  const handleDeleteUser = async (userId: string) => {
    const { ok, data } = await deleteAdminUserAccount(userId);
    if (!ok) {
      throw new Error(data?.error || "Failed to delete account");
    }
    setUsers((prev) => prev.filter((u) => u.id !== userId));
    setUsersPagination((prev) => (prev ? { ...prev, totalCount: Math.max(0, prev.totalCount - 1) } : prev));
  };

  const handleUpdateUserLocation = async (userId: string, location: string | null) => {
    const { ok, data } = await updateAdminUserLocation(userId, location);
    if (!ok) {
      throw new Error(data?.error || "Failed to update location");
    }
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
    activeTab, setActiveTab, isLoading, isLoadingUsers, analytics, users, usersPagination,
    userSearch, setUserSearch, userStatus, setUserStatus, loadUsersPage,
    sessions, settings, reports, linksCount,
    handleToggleRole, handleToggleSuspend, handleDeleteUser, handleUpdateUserLocation,
    handleSaveSettings, handleRevokeSession, handleUpdateReport, reload: loadAllData,
  };
}
