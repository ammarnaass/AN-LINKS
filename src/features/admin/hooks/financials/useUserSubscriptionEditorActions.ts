"use client";

import type React from "react";
import type {
  AdminPatchSubscriptionPayload,
  AdminUserSubscriptionSummary,
} from "../../types/admin.types";
import type { UserSubscriptionEditorTarget } from "../../types/subscription-editor.types";
import { buildUserSubscriptionAssignmentPayload } from "../../utils/subscription-editor.helpers";
import { useUserSubscriptionActions } from "./useAdminSubscribers";
import type { UserSubscriptionEditorState } from "./useUserSubscriptionEditorState";

export interface UserSubscriptionEditorActionsParams {
  target: UserSubscriptionEditorTarget | null;
  isAr: boolean;
  state: UserSubscriptionEditorState;
  onUpdated: (userId: string, nextSub: AdminUserSubscriptionSummary) => void;
}

/** Exposes assignment and quick-action mutation handlers for the subscription editor modal. */
export function useUserSubscriptionEditorActions({
  target,
  isAr,
  state,
  onUpdated,
}: UserSubscriptionEditorActionsParams) {
  const { isBusy, assignOrPay, patchSubscription } = useUserSubscriptionActions();

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    state.setFeedback(null);
    if (!target) return;
    try {
      const nextSub = await assignOrPay(
        target.userId,
        buildUserSubscriptionAssignmentPayload({
          userId: target.userId,
          mode: state.mode,
          planSlug: state.planSlug,
          cycle: state.cycle,
          durationDays: state.durationDays,
          reason: state.reason,
          currency: state.currency,
          amountPaid: state.amountPaid,
          paymentRef: state.paymentRef,
        })
      );
      onUpdated(target.userId, nextSub);
      state.setFeedback({
        type: "success",
        text: isAr ? "تم تحديث اشتراك المستخدم بنجاح" : "User subscription updated successfully",
      });
    } catch (err) {
      state.setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : (isAr ? "فشل تحديث الاشتراك" : "Failed to update subscription"),
      });
    }
  };

  const runPatch = async (payload: AdminPatchSubscriptionPayload, successText: string) => {
    state.setFeedback(null);
    if (!target) return;
    try {
      const nextSub = await patchSubscription(target.userId, payload);
      onUpdated(target.userId, nextSub);
      state.setFeedback({ type: "success", text: successText });
    } catch (err) {
      state.setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : (isAr ? "فشل تنفيذ الإجراء" : "Action failed"),
      });
    }
  };

  return { isBusy, handleAssignSubmit, runPatch };
}
