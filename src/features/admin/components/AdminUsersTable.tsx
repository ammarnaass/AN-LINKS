"use client";

import React from "react";
import { AdminUserItem } from "../types/admin.types";
import { AppBadge, AppButton } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { UserX, UserCheck, Shield, MapPin } from "lucide-react";

export interface AdminUsersTableProps {
  users: AdminUserItem[];
  onToggleSuspend: (userId: string, currentSuspended: boolean) => void;
  isUpdatingId?: string | null;
}

export function AdminUsersTable({
  users,
  onToggleSuspend,
  isUpdatingId,
}: AdminUsersTableProps) {
  const { t, locale, direction } = useTranslation();

  if (users.length === 0) {
    return (
      <div className={`p-8 text-center text-sm text-on-surface-variant ${getFontClass(locale)}`} dir={direction}>
        {t("admin.users.emptySearch")}
      </div>
    );
  }

  return (
    <div className={`overflow-x-auto w-full ${getFontClass(locale)}`} dir={direction}>
      <table className="w-full min-w-[640px] text-start text-xs">
        <thead className="bg-surface-container/60 text-on-surface-variant border-b border-outline-variant/30">
          <tr>
            <th className="py-3 px-4 font-bold">{t("admin.users.colUser")}</th>
            <th className="py-3 px-4 font-bold">{t("admin.users.colEmailShort")}</th>
            <th className="py-3 px-4 font-bold">{t("admin.users.colLocation")}</th>
            <th className="py-3 px-4 font-bold">{t("admin.users.colPermission")}</th>
            <th className="py-3 px-4 font-bold">{t("admin.users.colLinks")}</th>
            <th className="py-3 px-4 font-bold">{t("admin.users.colStatus")}</th>
            <th className="py-3 px-4 font-bold text-end">{t("admin.users.colActionsShort")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant/20">
          {users.map((u) => (
            <tr key={u.id} className="hover:bg-surface-container/30 transition-colors">
              <td className="py-3 px-4">
                <div className="flex flex-col">
                  <span className="font-bold text-on-surface">{u.displayName}</span>
                  <span className="text-[11px] text-primary" dir="ltr">@{u.username}</span>
                </div>
              </td>
              <td className="py-3 px-4 text-on-surface-variant font-mono" dir="ltr">
                {u.email}
              </td>
              <td className="py-3 px-4">
                {u.location ? (
                  <div className="flex items-center gap-1.5 text-on-surface">
                    <MapPin className="w-3.5 h-3.5 text-red-400 shrink-0" />
                    <span className="font-medium text-xs truncate max-w-[120px]" title={u.location}>
                      {u.location}
                    </span>
                  </div>
                ) : (
                  <span className="text-on-surface-variant/60 text-[11px] italic">
                    {t("admin.users.unspecified")}
                  </span>
                )}
              </td>
              <td className="py-3 px-4">
                {u.role === "ADMIN" ? (
                  <AppBadge variant="primary" size="sm" className="gap-1">
                    <Shield className="w-3 h-3" />
                    <span>{t("admin.users.roleOperator")}</span>
                  </AppBadge>
                ) : (
                  <AppBadge variant="neutral" size="sm">{t("admin.users.roleClient")}</AppBadge>
                )}
              </td>
              <td className="py-3 px-4 font-bold text-on-surface">
                {u.linksCount}
              </td>
              <td className="py-3 px-4">
                {u.isSuspended ? (
                  <AppBadge variant="error" size="sm" dot>{t("admin.users.statusSuspended")}</AppBadge>
                ) : (
                  <AppBadge variant="success" size="sm" dot>{t("admin.users.statusActive")}</AppBadge>
                )}
              </td>
              <td className="py-3 px-4 text-end">
                {u.role !== "ADMIN" && (
                  <AppButton
                    variant={u.isSuspended ? "outline" : "danger"}
                    size="sm"
                    isLoading={isUpdatingId === u.id}
                    onClick={() => onToggleSuspend(u.id, u.isSuspended)}
                    leftIcon={u.isSuspended ? <UserCheck className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
                  >
                    {u.isSuspended ? t("admin.users.activateBtn") : t("admin.users.suspendBtn")}
                  </AppButton>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
