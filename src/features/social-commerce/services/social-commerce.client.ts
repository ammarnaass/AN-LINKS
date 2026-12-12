import { fetchJson, postJson } from "@/shared/lib/api-client";
import type { AutoDmRuleDTO } from "../types/social-autodm.types";

export function fetchAutoDmRules() {
  return fetchJson<{ success?: boolean; rules?: AutoDmRuleDTO[]; error?: string }>(
    "/api/settings/social-autodm/rules"
  );
}

export function createAutoDmRule(payload: {
  platform: "INSTAGRAM";
  triggerKeyword: string;
  replyMessage: string;
  targetType: "BIO" | "CUSTOM_URL";
  customUrl?: string;
}) {
  return postJson<{ success?: boolean; rule?: AutoDmRuleDTO; error?: string }>(
    "/api/settings/social-autodm/rules",
    payload
  );
}

export function deleteAutoDmRule(id: string) {
  return fetchJson<{ success?: boolean; error?: string }>(
    `/api/settings/social-autodm/rules?id=${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
}
