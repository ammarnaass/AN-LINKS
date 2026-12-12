import { fetchJson, postJson } from "@/shared/lib/api-client";
import type { AudienceCustomerDTO, CrmSummaryStats } from "../types/crm.types";

export function fetchCrmCustomers(query?: string, tagFilter?: string) {
  const params = new URLSearchParams();
  if (query?.trim()) params.set("q", query.trim());
  if (tagFilter?.trim()) params.set("tag", tagFilter.trim());
  return fetchJson<{
    success?: boolean;
    customers?: AudienceCustomerDTO[];
    summary?: CrmSummaryStats;
    error?: string;
  }>(`/api/crm/customers?${params.toString()}`);
}

export function updateCustomerTags(customerId: string, tags: string[]) {
  return postJson<{ success?: boolean; error?: string }>(
    "/api/crm/customers",
    { customerId, tags },
    "PATCH"
  );
}
