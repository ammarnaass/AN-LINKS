import { fetchJson, postJson } from "@/shared/lib/api-client";

export async function fetchPublicSubscriptionPlans() {
  return fetchJson<{
    success?: boolean;
    plans?: unknown[];
    currency?: { code?: string; symbol?: string; exchangeRateToUSD?: number };
  }>("/api/subscriptions/plans");
}

export async function subscribePublicNewsletter(email: string) {
  return postJson<{ success?: boolean; message?: string; error?: string }>(
    "/api/newsletter/subscribe",
    { email }
  );
}
