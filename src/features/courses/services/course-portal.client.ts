import { getDictionary } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import type { CoursePortalDataDTO } from "../types/courses.types";

/** Load student course portal curriculum, progress, and enrollment status. */
export async function fetchCoursePortal(
  productId: string,
  token?: string,
  fetchFn: typeof fetch = fetch,
  locale: Locale = "ar"
): Promise<{ portal: CoursePortalDataDTO | null; error: string | null }> {
  const dict = getDictionary(locale);
  const query = token ? `?token=${encodeURIComponent(token)}` : "";
  try {
    const res = await fetchFn(`/api/learn/${encodeURIComponent(productId)}${query}`);
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success || !data?.portal) {
      return { portal: null, error: data?.error || dict.portals.courses.loadFailed };
    }
    return { portal: data.portal as CoursePortalDataDTO, error: null };
  } catch {
    return { portal: null, error: dict.portals.courses.connectError };
  }
}
