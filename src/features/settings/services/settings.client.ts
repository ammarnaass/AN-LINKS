import { ProfileSettingsInput } from "../validators/settings.validator";
import { resolveLocaleArg } from "@/shared/i18n/utils/api-messages";
import { getClientFallbackCopy } from "@/shared/i18n/utils/settings-validation-i18n";

export async function fetchProfileSettings() {
  const res = await fetch("/api/settings/profile");
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || getClientFallbackCopy(resolveLocaleArg()).fetchProfile);
  }
  return res.json();
}

export async function updateProfileSettings(input: ProfileSettingsInput) {
  const res = await fetch("/api/settings/profile", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || getClientFallbackCopy(resolveLocaleArg()).updateProfile);
  }
  return res.json();
}

export async function changeAccountPassword(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string
) {
  const res = await fetch("/api/settings/security/password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.error || data.message || getClientFallbackCopy(resolveLocaleArg()).changePassword);
  }
  return data;
}

export async function fetchTwoFactorStatus() {
  const res = await fetch("/api/settings/security/2fa");
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || getClientFallbackCopy(resolveLocaleArg()).fetch2fa);
  }
  return res.json();
}

export async function setupTwoFactorAuth() {
  const res = await fetch("/api/settings/security/2fa", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "setup" }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.error || getClientFallbackCopy(resolveLocaleArg()).setup2fa);
  }
  return data.data;
}

export async function verifyTwoFactorAuth(token: string) {
  const res = await fetch("/api/settings/security/2fa", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "verify", token }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.error || getClientFallbackCopy(resolveLocaleArg()).invalid2faCode);
  }
  return data;
}

export async function disableTwoFactorAuth(password: string) {
  const res = await fetch("/api/settings/security/2fa", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "disable", password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.error || getClientFallbackCopy(resolveLocaleArg()).disable2fa);
  }
  return data;
}
