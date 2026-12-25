import type {
  AdminCurrencyItem,
  AdminGrantSubscriptionPayload,
  AdminManualPaymentPayload,
} from "../types/admin.types";
import type {
  SubscriptionEditorCycle,
  SubscriptionEditorMode,
} from "../types/subscription-editor.types";

export interface SubscriptionAssignmentInput {
  userId: string;
  mode: SubscriptionEditorMode;
  planSlug: string;
  cycle: SubscriptionEditorCycle;
  durationDays: number;
  reason: string;
  currency: string;
  amountPaid: number;
  paymentRef: string;
}

/** Returns active currency codes, falling back to the built-in defaults when no catalog is loaded. */
export function getActiveCurrencyCodes(currencies: AdminCurrencyItem[]): string[] {
  return currencies.length > 0
    ? currencies.filter((c) => c.isActive).map((c) => c.code)
    : ["USD", "SAR", "AED", "EGP"];
}

/** Builds the admin grant or manual payment payload from the subscription editor form values. */
export function buildUserSubscriptionAssignmentPayload(
  input: SubscriptionAssignmentInput
): AdminGrantSubscriptionPayload | AdminManualPaymentPayload {
  if (input.mode === "GRANT") {
    return {
      action: "GRANT",
      planSlug: input.planSlug,
      billingCycle: input.cycle,
      durationDays: input.cycle === "CUSTOM" ? input.durationDays : undefined,
      reason: input.reason.trim(),
    };
  }
  return {
    action: "MANUAL_PAYMENT",
    planSlug: input.planSlug,
    billingCycle: input.cycle === "CUSTOM" ? "MONTHLY" : input.cycle,
    currency: input.currency,
    amountPaid: Number(input.amountPaid),
    paymentReference: input.paymentRef.trim(),
    idempotencyKey: `adm_${input.userId}_${Date.now()}`,
    notes: input.reason.trim() || undefined,
  };
}
