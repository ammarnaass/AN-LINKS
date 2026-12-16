import { fetchJson, postJson } from "@/shared/lib/api-client";
import type { PublicCurrencyDTO } from "@/shared/lib/money";
import type {
  AffiliateSummaryDTO,
  InvoiceDTO,
  PayoutBalanceDTO,
  PayoutProfileDTO,
  PayoutRequestDTO,
  SubscriptionDTO,
} from "../types/settings-billing.types";

export function fetchSettingsPayouts(currency?: string) {
  const qs = currency ? `?currency=${encodeURIComponent(currency)}` : "";
  return fetchJson<{
    success?: boolean;
    data?: {
      profile: PayoutProfileDTO | null;
      balance: PayoutBalanceDTO | null;
      history?: PayoutRequestDTO[];
      affiliate?: AffiliateSummaryDTO | null;
      hasPassword?: boolean;
      baseCurrency?: string;
      currencies?: PublicCurrencyDTO[];
    };
    error?: string;
  }>(`/api/settings/payouts${qs}`);
}

export function savePayoutIbanRequest(
  iban: string,
  beneficiaryName: string,
  currentPassword?: string
) {
  return postJson<{ success?: boolean; data?: PayoutProfileDTO; error?: string }>(
    "/api/settings/payouts",
    { action: "update-iban", iban, beneficiaryName, currentPassword }
  );
}

export function requestPayoutWithdrawal(
  amount: number,
  options?: { currency?: string; payoutRail?: "MANUAL" | "SARIE_INSTANT" }
) {
  return postJson<{ success?: boolean; error?: string }>("/api/settings/payouts", {
    action: "withdraw",
    amount,
    ...(options?.currency ? { currency: options.currency } : {}),
    ...(options?.payoutRail ? { payoutRail: options.payoutRail } : {}),
  });
}

export function fetchSettingsSubscription() {
  return fetchJson<{
    success?: boolean;
    data?: {
      subscription: SubscriptionDTO | null;
      invoices?: InvoiceDTO[];
      vatNumber?: string | null;
      sellerName?: string | null;
    };
    error?: string;
  }>("/api/settings/subscription");
}

export function cancelSettingsSubscription() {
  return postJson<{ success?: boolean; error?: string }>("/api/settings/subscription", {
    action: "cancel",
  });
}
