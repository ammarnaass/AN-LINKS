import { fetchJson, postJson } from "@/shared/lib/api-client";
import type { AffiliateLinkDTO, CreatorAffiliateProgramDTO } from "../types/creator-affiliate.types";

export function fetchAffiliateLinks() {
  return fetchJson<{ success?: boolean; links?: AffiliateLinkDTO[]; error?: string }>(
    "/api/affiliate/links"
  );
}

export function createAffiliateLink(payload: {
  creatorUsername: string;
  affiliateCode: string;
  targetType: "BIO";
}) {
  return postJson<{ success?: boolean; link?: AffiliateLinkDTO; error?: string }>(
    "/api/affiliate/links",
    payload
  );
}

export function fetchAffiliateProgramSettings() {
  return fetchJson<{ success?: boolean; program?: CreatorAffiliateProgramDTO; error?: string }>(
    "/api/affiliate/program"
  );
}

export function saveAffiliateProgramSettings(payload: {
  isEnabled: boolean;
  defaultCommissionRate: number;
  cookieDurationDays: number;
}) {
  return postJson<{ success?: boolean; error?: string }>(
    "/api/affiliate/program",
    payload
  );
}
