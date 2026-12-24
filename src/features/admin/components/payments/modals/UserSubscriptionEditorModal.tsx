"use client";

import React, { useState, useEffect } from "react";
import { AppButton, AppInput, useEscapeKey } from "@/shared/ui";
import { getFontClass, toIntlLocale, useTranslation } from "@/shared/i18n";
import { X, Crown, Check, AlertCircle, ShieldAlert } from "lucide-react";
import type {
  AdminCurrencyItem,
  AdminSubscriptionPlanItem,
  AdminUserSubscriptionSummary,
} from "../../../types/admin.types";
import { useUserSubscriptionActions } from "../../../hooks/financials/useAdminSubscribers";
import { SubscriptionStatusBadge } from "../tabs/SubscriptionStatusBadge";
import { UserSubscriptionQuickActions } from "./UserSubscriptionQuickActions";

export interface UserSubscriptionEditorTarget {
  userId: string;
  username: string;
  displayName: string;
  email: string;
  subscription?: AdminUserSubscriptionSummary | null;
}

export interface UserSubscriptionEditorModalProps {
  isOpen: boolean;
  target: UserSubscriptionEditorTarget | null;
  plans: AdminSubscriptionPlanItem[];
  currencies?: AdminCurrencyItem[];
  onClose: () => void;
  onUpdated: (userId: string, nextSub: AdminUserSubscriptionSummary) => void;
}

export function UserSubscriptionEditorModal({
  isOpen, target, plans, currencies = [], onClose, onUpdated,
}: UserSubscriptionEditorModalProps) {
  const { locale, direction } = useTranslation();
  const isAr = locale === "ar";
  const paidPlans = plans.filter((p) => p.slug !== "free" && p.isActive);

  const [mode, setMode] = useState<"GRANT" | "MANUAL_PAYMENT">("GRANT");
  const [planSlug, setPlanSlug] = useState("pro");
  const [cycle, setCycle] = useState<"MONTHLY" | "YEARLY" | "LIFETIME" | "CUSTOM">("YEARLY");
  const [durationDays, setDurationDays] = useState(30);
  const [reason, setReason] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [amountPaid, setAmountPaid] = useState(14);
  const [paymentRef, setPaymentRef] = useState("");
  const [extendDays, setExtendDays] = useState(30);
  const { isBusy, assignOrPay, patchSubscription } = useUserSubscriptionActions();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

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

  useEscapeKey(isOpen && !isBusy, onClose);
  if (!isOpen || !target) return null;

  const sub = target.subscription;
  const activeCurrencyCodes = currencies.length > 0 ? currencies.filter((c) => c.isActive).map((c) => c.code) : ["USD", "SAR", "AED", "EGP"];

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const nextSub =
        mode === "GRANT"
          ? await assignOrPay(target.userId, {
              action: "GRANT",
              planSlug,
              billingCycle: cycle,
              durationDays: cycle === "CUSTOM" ? durationDays : undefined,
              reason: reason.trim(),
            })
          : await assignOrPay(target.userId, {
              action: "MANUAL_PAYMENT",
              planSlug,
              billingCycle: cycle === "CUSTOM" ? "MONTHLY" : cycle,
              currency,
              amountPaid: Number(amountPaid),
              paymentReference: paymentRef.trim(),
              idempotencyKey: `adm_${target.userId}_${Date.now()}`,
              notes: reason.trim() || undefined,
            });

      onUpdated(target.userId, nextSub);
      setFeedback({ type: "success", text: isAr ? "تم تحديث اشتراك المستخدم بنجاح" : "User subscription updated successfully" });
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : (isAr ? "فشل تحديث الاشتراك" : "Failed to update subscription") });
    }
  };

  const runPatch = async (payload: Parameters<typeof patchSubscription>[1], successText: string) => {
    setFeedback(null);
    try {
      const nextSub = await patchSubscription(target.userId, payload);
      onUpdated(target.userId, nextSub);
      setFeedback({ type: "success", text: successText });
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : (isAr ? "فشل تنفيذ الإجراء" : "Action failed") });
    }
  };

  return (
    <div
      role="dialog" aria-modal="true"
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm ${getFontClass(locale)}`}
      dir={direction} onClick={(e) => { if (e.target === e.currentTarget && !isBusy) onClose(); }}
    >
      <div className="bg-surface-container-low rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-outline-variant/30 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-on-surface text-base">{target.displayName}</h3>
              <p className="text-xs font-mono text-on-surface-variant" dir="ltr">@{target.username} · {target.email}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface cursor-pointer"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-3.5 rounded-xl bg-surface-container border border-outline-variant/20 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="space-y-1">
            <div className="text-on-surface-variant">{isAr ? "الحالة الفعلية الحالية:" : "Current Effective Entitlement:"}</div>
            <SubscriptionStatusBadge subscription={sub} />
          </div>
          {sub?.currentPeriodEnd && (
            <div className="text-end font-mono text-[11px] text-on-surface-variant">
              {isAr ? "ينتهي:" : "Ends:"} {new Date(sub.currentPeriodEnd).toLocaleDateString(toIntlLocale(locale))}
            </div>
          )}
        </div>

        {sub?.hasGatewaySubscription && mode === "MANUAL_PAYMENT" && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{isAr ? "تنبيه: للمستخدم اشتراك نشط عبر بوابة دفع؛ تسجيل دفعة يدوية سيستبدله في المنصة دون إلغاء التجديد التلقائي لدى المزود." : "Warning: User has an active gateway subscription; manual payment replaces local entitlement without canceling remote PSP recurring billing."}</span>
          </div>
        )}

        {feedback && (
          <div className={`p-3 rounded-xl text-xs flex items-center gap-2 ${feedback.type === "success" ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30" : "bg-error/15 text-error border border-error/30"}`}>
            {feedback.type === "success" ? <Check className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
        )}

        <form onSubmit={handleAssignSubmit} className="space-y-3 pt-1">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-surface-container">
            {(["GRANT", "MANUAL_PAYMENT"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setMode(m)} className={`py-2 px-3 rounded-lg text-xs font-bold cursor-pointer transition ${mode === m ? "bg-primary text-on-primary shadow-sm" : "text-on-surface-variant hover:text-on-surface"}`}>
                {m === "GRANT" ? (isAr ? "منحة إدارية مجانية" : "Admin Grant (Free)") : (isAr ? "تسجيل دفعة خارجية بفاتورة" : "Manual Payment + Invoice")}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-on-surface mb-1">{isAr ? "الباقة" : "Plan"}</label>
              <select value={planSlug} onChange={(e) => setPlanSlug(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-outline-variant/40 bg-surface-container text-on-surface text-xs outline-none">
                {paidPlans.map((p) => (
                  <option key={p.id} value={p.slug}>{isAr ? p.nameAr : p.nameEn} ({p.slug})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface mb-1">{isAr ? "الدورة" : "Billing Cycle"}</label>
              <select value={cycle} onChange={(e) => setCycle(e.target.value as typeof cycle)} className="w-full px-3 py-2.5 rounded-xl border border-outline-variant/40 bg-surface-container text-on-surface text-xs outline-none">
                <option value="MONTHLY">{isAr ? "شهري (30 يوم)" : "Monthly (30d)"}</option>
                <option value="YEARLY">{isAr ? "سنوي (365 يوم)" : "Yearly (365d)"}</option>
                <option value="LIFETIME">{isAr ? "مدى الحياة" : "Lifetime"}</option>
                {mode === "GRANT" && <option value="CUSTOM">{isAr ? "مدة مخصصة بالأيام" : "Custom Days"}</option>}
              </select>
            </div>
          </div>

          {mode === "GRANT" && cycle === "CUSTOM" && (
            <AppInput label={isAr ? "عدد الأيام" : "Duration (Days)"} type="number" min={1} max={3650} value={durationDays} onChange={(e) => setDurationDays(Number(e.target.value))} />
          )}

          {mode === "MANUAL_PAYMENT" && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-on-surface mb-1">{isAr ? "العملة" : "Currency"}</label>
                <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-outline-variant/40 bg-surface-container text-on-surface text-xs font-mono outline-none">
                  {activeCurrencyCodes.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <AppInput label={isAr ? "المبلغ المدفوع" : "Amount Paid"} type="number" step="0.01" min={0.01} value={amountPaid} onChange={(e) => setAmountPaid(Number(e.target.value))} />
              <AppInput label={isAr ? "مرجع التحويل" : "Reference ID"} placeholder="BANK-2026-..." value={paymentRef} onChange={(e) => setPaymentRef(e.target.value)} />
            </div>
          )}

          <AppInput
            label={mode === "GRANT" ? (isAr ? "سبب المنح الإداري (إلزامي للتدقيق)" : "Grant Reason (Audit required)") : (isAr ? "ملاحظات إضافية (اختياري)" : "Notes (Optional)")}
            placeholder={isAr ? "مثال: باقة ترحيبية لشريك / حساب معتمد" : "e.g. Partner onboarding comp"}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />

          <div className="flex justify-end">
            <AppButton type="submit" variant="primary" size="sm" isLoading={isBusy}>
              {mode === "GRANT" ? (isAr ? "منح وتفعيل الباقة" : "Apply Admin Grant") : (isAr ? "تسجيل الدفعة وتفعيل الاشتراك" : "Record Payment & Activate")}
            </AppButton>
          </div>
        </form>

        {sub && sub.planSlug !== "free" && (
          <UserSubscriptionQuickActions
            isAr={isAr}
            isBusy={isBusy}
            sub={sub}
            extendDays={extendDays}
            onExtendDaysChange={setExtendDays}
            onPatch={runPatch}
          />
        )}
      </div>
    </div>
  );
}

export default UserSubscriptionEditorModal;
