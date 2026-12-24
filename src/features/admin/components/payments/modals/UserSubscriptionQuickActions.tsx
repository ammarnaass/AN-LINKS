"use client";

import React from "react";
import { AppButton } from "@/shared/ui";
import { CalendarPlus } from "lucide-react";
import type {
  AdminPatchSubscriptionPayload,
  AdminUserSubscriptionSummary,
} from "../../../types/admin.types";

export interface UserSubscriptionQuickActionsProps {
  isAr: boolean;
  isBusy: boolean;
  sub: AdminUserSubscriptionSummary;
  extendDays: number;
  onExtendDaysChange: (days: number) => void;
  onPatch: (payload: AdminPatchSubscriptionPayload, successText: string) => Promise<void>;
}

/** Quick-action strip for extending, revoking admin grants, or canceling an active subscription. */
export function UserSubscriptionQuickActions({
  isAr,
  isBusy,
  sub,
  extendDays,
  onExtendDaysChange,
  onPatch,
}: UserSubscriptionQuickActionsProps) {
  return (
    <div className="pt-4 border-t border-outline-variant/20 space-y-3">
      <h4 className="text-xs font-bold text-on-surface">
        {isAr ? "إدارة سريعة للاشتراك القائم" : "Manage Active Subscription / Grant"}
      </h4>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            min={1}
            max={365}
            value={extendDays}
            onChange={(e) => onExtendDaysChange(Number(e.target.value))}
            className="w-20 px-2.5 py-1.5 rounded-lg border border-outline-variant/40 bg-surface-container text-xs font-mono"
          />
          <AppButton
            type="button"
            variant="outline"
            size="sm"
            isLoading={isBusy}
            leftIcon={<CalendarPlus className="w-3.5 h-3.5" />}
            onClick={() =>
              void onPatch(
                { action: "EXTEND", extendDays },
                isAr ? `تم تمديد الصلاحية ${extendDays} يوماً` : `Extended by ${extendDays} days`
              )
            }
          >
            {isAr ? "تمديد (أيام)" : "Extend Days"}
          </AppButton>
        </div>
        {sub.grantId && (
          <AppButton
            type="button"
            variant="secondary"
            size="sm"
            isLoading={isBusy}
            onClick={() =>
              void onPatch(
                { action: "REVOKE_GRANT" },
                isAr ? "تم سحب المنحة الإدارية" : "Admin grant revoked"
              )
            }
          >
            {isAr ? "سحب المنحة الإدارية" : "Revoke Grant"}
          </AppButton>
        )}
        <AppButton
          type="button"
          variant="danger"
          size="sm"
          isLoading={isBusy}
          onClick={() =>
            void onPatch(
              { action: "CANCEL_IMMEDIATE" },
              isAr ? "تم الإلغاء الفوري والرجوع للباقة المجانية" : "Canceled immediately -> Free"
            )
          }
        >
          {isAr ? "إلغاء فوري → Free" : "Cancel Now → Free"}
        </AppButton>
      </div>
    </div>
  );
}
