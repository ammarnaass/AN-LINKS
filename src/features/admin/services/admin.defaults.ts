import { AdminPlatformSettings } from "../types/admin.types";

export const DEFAULT_PLATFORM_SETTINGS: AdminPlatformSettings = {
  siteName: "AN LINKS",
  supportEmail: "support@anlinks.dev",
  canonicalDomain: "anlinks.dev",
  maintenanceMode: false,
  maintenanceMessage: "المنصة تخضع لصيانة دورية مجدولة وسنعود للعمل خلال دقائق.",
  allowRegistration: true,
  rateLimitMaxAttempts: 5,
  linkSentinelActive: true,
};

// Stateful module store (in-memory runtime fallback when DB is unavailable)
export let statefulSettings: AdminPlatformSettings = {
  ...DEFAULT_PLATFORM_SETTINGS,
};

export function getStatefulSettings(): AdminPlatformSettings {
  return statefulSettings;
}

export function updateStatefulSettings(
  partial: Partial<AdminPlatformSettings>
): AdminPlatformSettings {
  statefulSettings = {
    ...statefulSettings,
    ...partial,
  };
  return statefulSettings;
}
