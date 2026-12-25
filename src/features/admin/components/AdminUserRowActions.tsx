"use client";

import React from "react";
import { AppButton } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";
import { ShieldCheck, UserCheck, UserX, Trash2, Crown } from "lucide-react";
import type { AdminUserItem } from "../types/admin.types";

interface AdminUserRowActionsProps {
  user: AdminUserItem;
  isUpdating: boolean;
  isAdmin: boolean;
  onToggleSuspend: (userId: string, currentSuspended: boolean) => void;
  onToggleRole: (userId: string, currentRole: string) => void;
  onDeleteUser?: (userId: string) => void;
  onManageSubscription?: (user: AdminUserItem) => void;
}

export function AdminUserRowActions({
  user: u,
  isUpdating,
  isAdmin,
  onToggleSuspend,
  onToggleRole,
  onDeleteUser,
  onManageSubscription,
}: AdminUserRowActionsProps) {
  const { t, locale } = useTranslation();

  return (
    <div className="inline-flex items-center gap-2">
      {onManageSubscription && (
        <AppButton
          variant="outline"
          size="sm"
          isLoading={isUpdating}
          onClick={() => onManageSubscription(u)}
          leftIcon={<Crown className="w-3.5 h-3.5 text-primary" />}
        >
          {locale === "ar" ? "الباقة" : "Plan"}
        </AppButton>
      )}
      <AppButton
        variant={isAdmin ? "outline" : "secondary"}
        size="sm"
        isLoading={isUpdating}
        onClick={() => onToggleRole(u.id, u.role)}
        leftIcon={<ShieldCheck className="w-3.5 h-3.5" />}
        title={isAdmin ? t("admin.users.demoteTitle") : t("admin.users.promoteTitle")}
      >
        {isAdmin ? t("admin.users.demoteBtn") : t("admin.users.promoteBtn")}
      </AppButton>

      <AppButton
        variant={u.isSuspended ? "outline" : "danger"}
        size="sm"
        isLoading={isUpdating}
        onClick={() => onToggleSuspend(u.id, u.isSuspended)}
        leftIcon={u.isSuspended ? <UserCheck className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
      >
        {u.isSuspended ? t("admin.users.activateBtn") : t("admin.users.suspendBtn")}
      </AppButton>

      {u.deletionRequestedAt && onDeleteUser && (
        <AppButton
          variant="danger"
          size="sm"
          isLoading={isUpdating}
          onClick={() => onDeleteUser(u.id)}
          leftIcon={<Trash2 className="w-3.5 h-3.5" />}
        >
          {t("admin.users.deleteForeverBtn")}
        </AppButton>
      )}
    </div>
  );
}
