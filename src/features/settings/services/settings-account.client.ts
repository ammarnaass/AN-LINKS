import { fetchJson, postJson } from "@/shared/lib/api-client";
import type { UserSessionDTO } from "@/features/auth";

export interface CustomDomainDto {
  customDomain: string | null;
  domainVerified: boolean;
  verificationToken: string | null;
  domainVerifiedAt: string | null;
  instructions?: {
    cname: { type: string; name: string; target: string };
    txt: { type: string; name: string; value: string };
  };
}

export function fetchDeletionRequestStatus() {
  return fetchJson<{ success?: boolean; pending?: boolean }>("/api/settings/delete-request");
}

export function submitAccountDeletionRequest(currentPassword: string) {
  return postJson<{ success?: boolean; message?: string; error?: string }>(
    "/api/settings/delete-request",
    { currentPassword }
  );
}

export function fetchCustomDomainData() {
  return fetchJson<{ success?: boolean; data?: CustomDomainDto; error?: string }>(
    "/api/profile/custom-domain"
  );
}

export function saveCustomDomain(domain: string) {
  return postJson<{ success?: boolean; message?: string; error?: string }>(
    "/api/profile/custom-domain",
    { domain }
  );
}

export function verifyCustomDomainDns() {
  return fetchJson<{
    success?: boolean;
    verified?: boolean;
    message?: string;
    data?: { hostingSynced?: boolean };
    error?: string;
  }>("/api/profile/custom-domain", { method: "PUT" });
}

export function removeCustomDomain() {
  return fetchJson<{ success?: boolean; error?: string }>("/api/profile/custom-domain", {
    method: "DELETE",
  });
}

export function fetchUserSessions() {
  return fetchJson<{ success?: boolean; sessions?: UserSessionDTO[]; error?: string }>(
    "/api/auth/sessions"
  );
}

export function revokeUserSession(sessionId: string) {
  return fetchJson<{ success?: boolean; error?: string }>(
    `/api/auth/sessions/${encodeURIComponent(sessionId)}`,
    { method: "DELETE" }
  );
}

export function revokeOtherUserSessions() {
  return fetchJson<{ success?: boolean; message?: string; error?: string }>(
    "/api/auth/sessions/revoke-others",
    { method: "POST" }
  );
}
