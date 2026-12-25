"use client";

import { useEffect, useState } from "react";
import type { AdminSubscriptionPlanItem } from "../../types/admin.types";
import type {
  SubscriptionEditorCycle,
  SubscriptionEditorFeedback,
  SubscriptionEditorMode,
  UserSubscriptionEditorTarget,
} from "../../types/subscription-editor.types";

export interface UserSubscriptionEditorStateParams {
  isOpen: boolean;
  target: UserSubscriptionEditorTarget | null;
  plans: AdminSubscriptionPlanItem[];
}

/** Owns the subscription editor form fields and resets them whenever the modal opens for a target. */
export function useUserSubscriptionEditorState({
  isOpen,
  target,
  plans,
}: UserSubscriptionEditorStateParams) {
  const paidPlans = plans.filter((p) => p.slug !== "free" && p.isActive);

  const [mode, setMode] = useState<SubscriptionEditorMode>("GRANT");
  const [planSlug, setPlanSlug] = useState("pro");
  const [cycle, setCycle] = useState<SubscriptionEditorCycle>("YEARLY");
  const [durationDays, setDurationDays] = useState(30);
  const [reason, setReason] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [amountPaid, setAmountPaid] = useState(14);
  const [paymentRef, setPaymentRef] = useState("");
  const [extendDays, setExtendDays] = useState(30);
  const [feedback, setFeedback] = useState<SubscriptionEditorFeedback | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const defaultSlug = target?.subscription?.planSlug && target.subscription.planSlug !== "free"
      ? target.subscription.planSlug
      : paidPlans[0]?.slug || "pro";
    setPlanSlug(defaultSlug);
    setCycle("YEARLY");
    setDurationDays(30);
    setReason("");
    setCurrency("USD");
    setAmountPaid(140);
    setPaymentRef("");
    setExtendDays(30);
    setFeedback(null);
  }, [isOpen, target]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    paidPlans,
    mode,
    setMode,
    planSlug,
    setPlanSlug,
    cycle,
    setCycle,
    durationDays,
    setDurationDays,
    reason,
    setReason,
    currency,
    setCurrency,
    amountPaid,
    setAmountPaid,
    paymentRef,
    setPaymentRef,
    extendDays,
    setExtendDays,
    feedback,
    setFeedback,
  };
}

export type UserSubscriptionEditorState = ReturnType<typeof useUserSubscriptionEditorState>;
