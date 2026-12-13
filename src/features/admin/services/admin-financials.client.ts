import type {
  FinancialOverviewStats,
  AdminGatewayDetails,
  UpdateGatewayInput,
  AdminSubscriptionPlanItem,
  UpsertPlanInput,
  AdminPlanQuotaConfig,
  AdminTransactionsQuery,
  AdminTransactionsResult,
} from "../types/admin.types";
import { adminFinancialsRequest } from "./admin-financials-catalog.client";

export {
  fetchAdminCurrencies,
  updateAdminCurrency,
  createAdminCurrency,
  syncLiveExchangeRates,
  fetchAdminCoupons,
  createAdminCoupon,
  toggleAdminCoupon,
  deleteAdminCoupon,
} from "./admin-financials-catalog.client";

/** Fetch financial overview statistics. */
export async function fetchFinancialOverview(): Promise<FinancialOverviewStats> {
  return adminFinancialsRequest<FinancialOverviewStats>("/api/admin/financials/overview", {
    method: "GET",
  });
}

/** Fetch all configured payment gateways. */
export async function fetchAdminGateways(): Promise<AdminGatewayDetails[]> {
  return adminFinancialsRequest<AdminGatewayDetails[]>("/api/admin/financials/gateways", {
    method: "GET",
  });
}

/** Update or toggle a payment gateway. */
export async function updateAdminGateway(input: UpdateGatewayInput): Promise<AdminGatewayDetails> {
  return adminFinancialsRequest<AdminGatewayDetails>("/api/admin/financials/gateways", {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

/** Fetch all subscription plans with multi-currency pricing and quotas. */
export async function fetchAdminPlans(): Promise<AdminSubscriptionPlanItem[]> {
  return adminFinancialsRequest<AdminSubscriptionPlanItem[]>("/api/admin/financials/plans", {
    method: "GET",
  });
}

/** Create or update a subscription plan. */
export async function upsertAdminPlan(input: UpsertPlanInput): Promise<AdminSubscriptionPlanItem> {
  if (input.id) {
    return adminFinancialsRequest<AdminSubscriptionPlanItem>(
      `/api/admin/financials/plans/${encodeURIComponent(input.id)}`,
      { method: "PUT", body: JSON.stringify(input) }
    );
  }
  return adminFinancialsRequest<AdminSubscriptionPlanItem>("/api/admin/financials/plans", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

/** Delete or deactivate a subscription plan. */
export async function deleteAdminPlan(
  id: string
): Promise<{ success: boolean; deactivated?: boolean; message?: string }> {
  return adminFinancialsRequest<{ success: boolean; deactivated?: boolean; message?: string }>(
    `/api/admin/financials/plans/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
}

/** Update plan quota limits and feature toggles. */
export async function updateAdminPlanQuotas(
  planId: string,
  quotas: Partial<AdminPlanQuotaConfig>
): Promise<unknown> {
  return adminFinancialsRequest("/api/admin/financials/quotas", {
    method: "PUT",
    body: JSON.stringify({ planId, ...quotas }),
  });
}

/** Fetch paginated admin transactions and invoices. */
export async function fetchAdminTransactions(
  query?: AdminTransactionsQuery
): Promise<AdminTransactionsResult> {
  const params = new URLSearchParams();
  if (query?.page !== undefined) params.set("page", String(query.page));
  if (query?.limit !== undefined) params.set("limit", String(query.limit));
  if (query?.status) params.set("status", query.status);
  if (query?.gateway) params.set("gateway", query.gateway);
  if (query?.search) params.set("search", query.search);

  const qs = params.toString();
  const url = qs ? `/api/admin/financials/transactions?${qs}` : "/api/admin/financials/transactions";
  return adminFinancialsRequest<AdminTransactionsResult>(url, { method: "GET" });
}
