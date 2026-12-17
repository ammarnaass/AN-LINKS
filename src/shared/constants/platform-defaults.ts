import type { AdminPlatformSettings } from "../types/platform.types";

/** Pure default platform settings safe for both client UI fallback and server runtime hydration. */
export const DEFAULT_PLATFORM_SETTINGS: AdminPlatformSettings = {
  siteName: "AN LINKS",
  supportEmail: "support@anlinks.dev",
  canonicalDomain: "anlinks.dev",
  maintenanceMode: false,
  maintenanceMessage: "المنصة تخضع لصيانة دورية مجدولة وسنعود للعمل خلال دقائق.",
  allowRegistration: true,
  autoDetectVisitorCurrency: false,
  rateLimitMaxAttempts: 5,
  linkSentinelActive: true,
};
