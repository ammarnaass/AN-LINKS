"use client";

import { useCallback } from "react";
import type { AdminUserItem } from "../types/admin.types";
import {
  createAdminConsoleActions,
  type AdminUserStatusFilter,
} from "./admin-console-actions.helper";
import { useAdminConsoleData } from "./useAdminConsoleData";

export type { AdminUserStatusFilter };

export function useAdminConsole() {
  const {
    setUsers, setUsersPagination, setSettings, setSessions, setReports, loadAllData,
    ...data
  } = useAdminConsoleData();

  const actions = createAdminConsoleActions({ setUsers, setUsersPagination, setSettings, setSessions, setReports });

  const updateUserSubscriptionInState = useCallback(
    (userId: string, subscription: AdminUserItem["subscription"]) => {
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, subscription } : u)));
    },
    [setUsers]
  );

  return {
    ...data,
    updateUserSubscriptionInState,
    ...actions,
    reload: () => loadAllData(),
  };
}
