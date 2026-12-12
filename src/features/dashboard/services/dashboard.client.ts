import { fetchJson, postJson } from "@/shared/lib/api-client";
import type { DashboardSummaryData } from "../types/dashboard.types";
import type { PreviewLinkItem, PreviewSocialItem, PreviewState } from "../context/preview-mappers";

export function fetchDashboardSummary() {
  return fetchJson<{ success?: boolean; summary?: DashboardSummaryData }>(
    "/api/dashboard/summary"
  );
}

export async function fetchDashboardPreviewBundle() {
  const [profileRes, linksRes] = await Promise.all([
    fetchJson<{ profile?: Partial<PreviewState> }>("/api/profile"),
    fetchJson<{ links?: PreviewLinkItem[]; socials?: PreviewSocialItem[] }>("/api/links"),
  ]);
  return {
    profileData: profileRes.ok ? profileRes.data : null,
    linksData: linksRes.ok ? linksRes.data : null,
  };
}

export function patchDashboardPublishStatus(isPublished: boolean) {
  return postJson<{ success?: boolean }>("/api/profile", { isPublished }, "PATCH");
}

export function fetchDashboardSubscriptionSnapshot() {
  return fetchJson<{
    success?: boolean;
    data?: {
      subscription?: {
        plan?: { nameAr?: string; nameEn?: string; slug?: string; badgeAr?: string | null };
        isSubscribed?: boolean;
        billingCycle?: string;
        currentPeriodEnd?: string | null;
        amountPaid?: number;
        currency?: string;
        quotas?: {
          links?: { used?: number; max?: number };
          customDomain?: boolean;
          removeBranding?: boolean;
          allowAppointments?: boolean;
          storeCommissionRate?: number;
        };
      };
    };
  }>("/api/settings/subscription");
}
