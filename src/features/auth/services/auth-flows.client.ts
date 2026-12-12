import { fetchJson, postJson } from "@/shared/lib/api-client";

export async function requestPasswordReset(email: string) {
  return postJson<{ success?: boolean; previewResetToken?: string; message?: string; error?: string }>(
    "/api/auth/forgot-password",
    { email }
  );
}

export async function submitPasswordReset(token: string, newPassword: string) {
  return postJson<{ success?: boolean; error?: string }>("/api/auth/reset-password", {
    token,
    newPassword,
  });
}

export async function verifyEmailTokenRequest(token: string) {
  return postJson<{ success?: boolean; message?: string; error?: string }>("/api/auth/verify-email", {
    token,
  });
}

export async function resendVerificationEmailRequest(email?: string) {
  return postJson<{ success?: boolean; previewToken?: string; message?: string; error?: string }>(
    "/api/auth/resend-verification",
    { email }
  );
}

export async function fetchOAuthProviderStatuses() {
  return fetchJson<{ providers?: Array<{ id: string; enabled: boolean }> }>("/api/auth/oauth-status");
}

export async function verifyOAuth2faSession(totpCode: string) {
  return postJson<{ success?: boolean; error?: string }>("/api/auth/verify-oauth-2fa", {
    totpCode: totpCode.trim(),
  });
}

export async function cancelOAuth2faSession() {
  return fetch("/api/auth/verify-oauth-2fa", { method: "DELETE" }).catch(() => {});
}

export async function checkUsernameAvailability(username: string, signal?: AbortSignal) {
  return fetchJson<{ available?: boolean; reason?: string }>(
    `/api/auth/check-username?username=${encodeURIComponent(username)}`,
    { signal, cache: "no-store" }
  );
}

export async function fetchVerifiedAuthSession() {
  return fetchJson<{ user?: { role?: string } }>("/api/auth/session", { cache: "no-store" });
}
