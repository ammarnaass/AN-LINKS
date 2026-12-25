"use client";

import React from "react";
import { ConfirmActionModal } from "@/shared/ui";
import type {
  AdminCurrencyItem,
  AdminSubscriptionPlanItem,
  AdminUserItem,
  AdminUserSubscriptionSummary,
} from "../types/admin.types";
import { AdminEditLocationModal } from "./AdminEditLocationModal";
import { UserSubscriptionEditorModal } from "./payments/modals/UserSubscriptionEditorModal";

interface AdminUsersTabModalsProps {
  t: (key: string) => string;
  editingLocationUser: AdminUserItem | null;
  setEditingLocationUser: (user: AdminUserItem | null) => void;
  deleteTargetUser: AdminUserItem | null;
  setDeleteTargetUser: (user: AdminUserItem | null) => void;
  subTargetUser: AdminUserItem | null;
  setSubTargetUser: React.Dispatch<React.SetStateAction<AdminUserItem | null>>;
  localUpdatingId: string | null;
  runAction: (userId: string, fn: () => Promise<void> | void) => Promise<void>;
  onUpdateLocation?: (userId: string, location: string | null) => Promise<void> | void;
  onDeleteUser?: (userId: string) => Promise<void> | void;
  onSubscriptionUpdated?: (userId: string, nextSub: AdminUserSubscriptionSummary) => void;
  catalogPlans: AdminSubscriptionPlanItem[];
  catalogCurrencies: AdminCurrencyItem[];
}

export function AdminUsersTabModals({
  t,
  editingLocationUser,
  setEditingLocationUser,
  deleteTargetUser,
  setDeleteTargetUser,
  subTargetUser,
  setSubTargetUser,
  localUpdatingId,
  runAction,
  onUpdateLocation,
  onDeleteUser,
  onSubscriptionUpdated,
  catalogPlans,
  catalogCurrencies,
}: AdminUsersTabModalsProps) {
  return (
    <>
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
    </>
  );
}
