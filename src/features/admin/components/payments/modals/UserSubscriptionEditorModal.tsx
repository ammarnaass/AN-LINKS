"use client";

import React from "react";
import { useEscapeKey } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import type { UserSubscriptionEditorModalProps } from "../../../types/subscription-editor.types";
import { useUserSubscriptionEditorState } from "../../../hooks/financials/useUserSubscriptionEditorState";
import { useUserSubscriptionEditorActions } from "../../../hooks/financials/useUserSubscriptionEditorActions";
import { getActiveCurrencyCodes } from "../../../utils/subscription-editor.helpers";
import { SubscriptionEditorHeader } from "./subscription-editor/SubscriptionEditorHeader";
import { SubscriptionEntitlementSummary } from "./subscription-editor/SubscriptionEntitlementSummary";
import { SubscriptionGatewayWarning } from "./subscription-editor/SubscriptionGatewayWarning";
import { SubscriptionEditorFeedback } from "./subscription-editor/SubscriptionEditorFeedback";
import { SubscriptionEditorForm } from "./subscription-editor/SubscriptionEditorForm";
import { UserSubscriptionQuickActions } from "./UserSubscriptionQuickActions";

export type {
  UserSubscriptionEditorTarget,
  UserSubscriptionEditorModalProps,
} from "../../../types/subscription-editor.types";

export function UserSubscriptionEditorModal({
  isOpen, target, plans, currencies = [], onClose, onUpdated,
}: UserSubscriptionEditorModalProps) {
  const { locale, direction } = useTranslation();
  const isAr = locale === "ar";
  const state = useUserSubscriptionEditorState({ isOpen, target, plans });
  const { isBusy, handleAssignSubmit, runPatch } = useUserSubscriptionEditorActions({
    target, isAr, state, onUpdated,
  });

  useEscapeKey(isOpen && !isBusy, onClose);
  if (!isOpen || !target) return null;

  const sub = target.subscription;
  const activeCurrencyCodes = getActiveCurrencyCodes(currencies);

  return (
    <div
      role="dialog" aria-modal="true"
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm ${getFontClass(locale)}`}
      dir={direction} onClick={(e) => { if (e.target === e.currentTarget && !isBusy) onClose(); }}
    >
      <div className="bg-surface-container-low rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-outline-variant/30 space-y-5">
        <SubscriptionEditorHeader target={target} onClose={onClose} />
        <SubscriptionEntitlementSummary subscription={sub} isAr={isAr} locale={locale} />
        {sub?.hasGatewaySubscription && state.mode === "MANUAL_PAYMENT" && <SubscriptionGatewayWarning isAr={isAr} />}
        {state.feedback && <SubscriptionEditorFeedback feedback={state.feedback} />}
        <SubscriptionEditorForm
          state={state} activeCurrencyCodes={activeCurrencyCodes}
          isAr={isAr} isBusy={isBusy} onSubmit={handleAssignSubmit}
        />
        {sub && sub.planSlug !== "free" && (
          <UserSubscriptionQuickActions
            isAr={isAr} isBusy={isBusy} sub={sub}
            extendDays={state.extendDays} onExtendDaysChange={state.setExtendDays} onPatch={runPatch}
          />
        )}
      </div>
    </div>
  );
}

export default UserSubscriptionEditorModal;
