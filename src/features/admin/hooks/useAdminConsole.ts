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
import { AdminSessionDTO } from "@/features/auth";
import { fetchAdminDashboardBundle, fetchAdminUsersPage } from "../services/admin-console.client";
import {
  buildAdminUsersUrl,
  createAdminConsoleActions,
  SEARCH_DEBOUNCE_MS,
  type AdminUserStatusFilter,
} from "./admin-console-actions.helper";

export type { AdminUserStatusFilter };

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
  const [includeDemoAnalytics, setIncludeDemoAnalytics] = useState<boolean>(false);

  const loadAllData = useCallback(async (demoOverride?: boolean) => {
    const showDemo = typeof demoOverride === "boolean" ? demoOverride : includeDemoAnalytics;
    setIsLoading(true);
    try {
      const currentUsersPage = usersPageRef.current;
      const usersUrl = buildAdminUsersUrl(currentUsersPage, userSearchRef.current, userStatusRef.current);
      const {
        analytics: nextAnalytics,
        usersData: uRes,
        sessions: nextSessions,
        settings: nextSettings,
        reports: nextReports,
        linksTotal,
      } = await fetchAdminDashboardBundle(usersUrl, showDemo);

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
  }, [includeDemoAnalytics]);

  const fetchUsers = useCallback(
    async (page: number, search: string, status: AdminUserStatusFilter) => {
      const safePage = Math.max(1, Math.floor(page));
      setIsLoadingUsers(true);
      try {
        const { ok, data } = await fetchAdminUsersPage(buildAdminUsersUrl(safePage, search, status));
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

  const toggleIncludeDemoAnalytics = useCallback(
    (next: boolean) => {
      setIncludeDemoAnalytics(next);
      void loadAllData(next);
    },
    [loadAllData]
  );

  const actions = createAdminConsoleActions({ setUsers, setUsersPagination, setSettings, setSessions, setReports });

  const updateUserSubscriptionInState = useCallback(
    (userId: string, subscription: AdminUserItem["subscription"]) => {
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, subscription } : u)));
    },
    []
  );

  return {
    activeTab, setActiveTab, isLoading, isLoadingUsers, analytics, users, usersPagination,
    userSearch, setUserSearch, userStatus, setUserStatus, loadUsersPage,
    sessions, settings, reports, linksCount, includeDemoAnalytics, toggleIncludeDemoAnalytics,
    updateUserSubscriptionInState,
    ...actions,
    reload: () => loadAllData(),
  };
}
