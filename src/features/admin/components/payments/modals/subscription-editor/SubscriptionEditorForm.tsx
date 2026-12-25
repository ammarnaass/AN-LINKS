"use client";

import React from "react";
import { AppButton, AppInput } from "@/shared/ui";
import type { UserSubscriptionEditorState } from "../../../../hooks/financials/useUserSubscriptionEditorState";
import { SubscriptionModeToggle } from "./SubscriptionModeToggle";
import { SubscriptionPlanCycleFields } from "./SubscriptionPlanCycleFields";
import { SubscriptionManualPaymentFields } from "./SubscriptionManualPaymentFields";

export interface SubscriptionEditorFormProps {
  state: UserSubscriptionEditorState;
  activeCurrencyCodes: string[];
  isAr: boolean;
  isBusy: boolean;
  onSubmit: (e: React.FormEvent) => Promise<void>;
}

export function SubscriptionEditorForm({
  state,
  activeCurrencyCodes,
  isAr,
  isBusy,
  onSubmit,
}: SubscriptionEditorFormProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-3 pt-1">
      <SubscriptionModeToggle mode={state.mode} onModeChange={state.setMode} isAr={isAr} />
      <SubscriptionPlanCycleFields
        planSlug={state.planSlug} onPlanSlugChange={state.setPlanSlug}
        cycle={state.cycle} onCycleChange={state.setCycle}
        mode={state.mode} paidPlans={state.paidPlans} isAr={isAr}
      />
      {state.mode === "GRANT" && state.cycle === "CUSTOM" && (
        <AppInput label={isAr ? "عدد الأيام" : "Duration (Days)"} type="number" min={1} max={3650} value={state.durationDays} onChange={(e) => state.setDurationDays(Number(e.target.value))} />
      )}
      {state.mode === "MANUAL_PAYMENT" && (
        <SubscriptionManualPaymentFields
          activeCurrencyCodes={activeCurrencyCodes} currency={state.currency}
          onCurrencyChange={state.setCurrency} amountPaid={state.amountPaid}
          onAmountPaidChange={state.setAmountPaid} paymentRef={state.paymentRef}
          onPaymentRefChange={state.setPaymentRef} isAr={isAr}
        />
      )}
      <AppInput
        label={state.mode === "GRANT" ? (isAr ? "سبب المنح الإداري (إلزامي للتدقيق)" : "Grant Reason (Audit required)") : (isAr ? "ملاحظات إضافية (اختياري)" : "Notes (Optional)")}
        placeholder={isAr ? "مثال: باقة ترحيبية لشريك / حساب معتمد" : "e.g. Partner onboarding comp"}
        value={state.reason}
        onChange={(e) => state.setReason(e.target.value)}
      />
      <div className="flex justify-end">
        <AppButton type="submit" variant="primary" size="sm" isLoading={isBusy}>
          {state.mode === "GRANT" ? (isAr ? "منح وتفعيل الباقة" : "Apply Admin Grant") : (isAr ? "تسجيل الدفعة وتفعيل الاشتراك" : "Record Payment & Activate")}
        </AppButton>
      </div>
    </form>
  );
}
