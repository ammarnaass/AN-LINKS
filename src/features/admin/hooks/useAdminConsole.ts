"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  AdminTabKey,
  AdminAnalyticsData,
  AdminPlatformSettings,
  AdminReportItem,
  AdminUserItem,
  AdminUsersPagination,
} from "../types/admin.types";
import { AdminSessionDTO } from "@/features/auth/types/session.types";

const ADMIN_USERS_PAGE_SIZE = 50;

export function useAdminConsole() {
  const [activeTab, setActiveTab] = useState<AdminTabKey>("analytics");
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);

  const [analytics, setAnalytics] = useState<AdminAnalyticsData | null>(null);
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [usersPagination, setUsersPagination] = useState<AdminUsersPagination | null>(null);
  const usersPageRef = useRef<number>(1);
  const [sessions, setSessions] = useState<AdminSessionDTO[]>([]);
  const [settings, setSettings] = useState<AdminPlatformSettings | null>(null);
  const [reports, setReports] = useState<AdminReportItem[]>([]);
  const [linksCount, setLinksCount] = useState<number>(0);

  const loadAllData = useCallback(async () => {
    setIsLoading(true);
    try {
      const currentUsersPage = usersPageRef.current;
      const [anRes, uRes, sRes, setRes, rRes, lRes] = await Promise.all([
        fetch("/api/admin/analytics").then((r) => (r.ok ? r.json() : null)),
        fetch(`/api/admin/users?page=${currentUsersPage}&pageSize=${ADMIN_USERS_PAGE_SIZE}`).then((r) =>
          r.ok ? r.json() : null
        ),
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
      if (lRes?.total !== undefined) {
        setLinksCount(lRes.total);
      } else if (anRes?.analytics?.totalLinks !== undefined) {
        setLinksCount(anRes.analytics.totalLinks);
      }
    } catch (err) {
      console.error("Admin data load error:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadUsersPage = useCallback(async (page: number) => {
    const safePage = Math.max(1, Math.floor(page));
    setIsLoadingUsers(true);
    try {
      const res = await fetch(`/api/admin/users?page=${safePage}&pageSize=${ADMIN_USERS_PAGE_SIZE}`);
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
  }, []);

  useEffect(() => {
    loadAllData();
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
      throw new Error(err?.error || "فشل تعديل الرتبة");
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
      throw new Error(err?.error || "فشل تعديل حالة الحساب");
    }
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, isSuspended: newSuspended } : u)));
  };

  const handleDeleteUser = async (userId: string) => {
    const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/delete`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error || "فشل تنفيذ حذف الحساب");
    }
    setUsers((prev) => prev.filter((u) => u.id !== userId));
    setUsersPagination((prev) =>
      prev ? { ...prev, totalCount: Math.max(0, prev.totalCount - 1) } : prev
    );
  };

  const handleUpdateUserLocation = async (userId: string, location: string | null) => {
    const res = await fetch(`/api/admin/users/${userId}/location`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ location }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "فشل تحديث الموقع الجغرافي");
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
    if (!res.ok) throw new Error("فشل إنهاء الجلسة");
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
  };

  const handleUpdateReport = async (reportId: string, status: "RESOLVED" | "DISMISSED") => {
    const res = await fetch(`/api/admin/reports/${reportId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) throw new Error("فشل معالجة البلاغ");
    setReports((prev) => prev.map((r) => (r.id === reportId ? { ...r, status } : r)));
  };

  return {
    activeTab,
    setActiveTab,
    isLoading,
    isLoadingUsers,
    analytics,
    users,
    usersPagination,
    loadUsersPage,
    sessions,
    settings,
    reports,
    linksCount,
    handleToggleRole,
    handleToggleSuspend,
    handleDeleteUser,
    handleUpdateUserLocation,
    handleSaveSettings,
    handleRevokeSession,
    handleUpdateReport,
    reload: loadAllData,
  };
}
