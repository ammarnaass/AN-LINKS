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
import { AdminSessionDTO } from "@/features/auth/types/session.types";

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
      const [anRes, uRes, sRes, setRes, rRes, lRes] = await Promise.all([
        fetch("/api/admin/analytics").then((r) => (r.ok ? r.json() : null)),
        fetch(usersUrl).then((r) => (r.ok ? r.json() : null)),
        fetch("/api/admin/sessions").then((r) => (r.ok ? r.json() : null)),
        fetch("/api/admin/settings").then((r) => (r.ok ? r.json() : null)),
        fetch("/api/admin/reports").then((r) => (r.ok ? r.json() : null)),
        fetch("/api/admin/links?limit=1").then((r) => (r.ok ? r.json() : null)),
      ]);

      if (anRes?.analytics) setAnalytics(anRes.analytics);
      if (uRes?.users) setUsers(uRes.users);
      if (uRes?.pagination) {
        setUsersPagination(uRes.pagination);
        usersPageRef.current = uRes.pagination.page ?? currentUsersPage;
      }
      if (sRes?.sessions) setSessions(sRes.sessions);
      if (setRes?.settings) setSettings(setRes.settings);
      if (rRes?.reports) setReports(rRes.reports);
      if (lRes?.total !== undefined) setLinksCount(lRes.total);
      else if (anRes?.analytics?.totalLinks !== undefined) setLinksCount(anRes.analytics.totalLinks);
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
        const res = await fetch(buildUsersUrl(safePage, search, status));
        if (!res.ok) return;
        const data = await res.json();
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
    const res = await fetch(`/api/admin/users/${userId}/role`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: newRole }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error || "Failed to update role");
    }
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u)));
  };

  const handleToggleSuspend = async (userId: string, currentSuspended: boolean) => {
    const newSuspended = !currentSuspended;
    const res = await fetch(`/api/admin/users/${userId}/suspend`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isSuspended: newSuspended }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error || "Failed to update account status");
    }
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, isSuspended: newSuspended } : u)));
  };

  const handleDeleteUser = async (userId: string) => {
    const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/delete`, { method: "DELETE" });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error || "Failed to delete account");
    }
    setUsers((prev) => prev.filter((u) => u.id !== userId));
    setUsersPagination((prev) => (prev ? { ...prev, totalCount: Math.max(0, prev.totalCount - 1) } : prev));
  };

  const handleUpdateUserLocation = async (userId: string, location: string | null) => {
    const res = await fetch(`/api/admin/users/${userId}/location`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ location }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Failed to update location");
    }
    const data = await res.json();
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, location: data.location } : u)));
  };

  const handleSaveSettings = async (partial: Partial<AdminPlatformSettings>): Promise<boolean> => {
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(partial),
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (data?.settings) setSettings(data.settings);
      return true;
    } catch {
      return false;
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    const res = await fetch(`/api/admin/sessions/${sessionId}`, { method: "DELETE" });
    if (!res.ok) throw new Error("Failed to revoke session");
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
  };

  const handleUpdateReport = async (reportId: string, status: "RESOLVED" | "DISMISSED") => {
    const res = await fetch(`/api/admin/reports/${reportId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) throw new Error("Failed to update report");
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
