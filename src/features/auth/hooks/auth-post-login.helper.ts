import { fetchVerifiedAuthSession } from "../services/auth-flows.client";
import { resolvePostAuthDestination } from "../utils/auth-ui.utils";

/** Fetches the verified session role after login and guards /admin redirects for non-admin users. */
export async function resolveVerifiedPostLoginDestination(
  searchParams?: { get: (key: string) => string | null } | null
): Promise<string> {
  let verifiedRole: "ADMIN" | "USER" = "USER";
  try {
    const { ok, data: sessJson } = await fetchVerifiedAuthSession();
    if (ok && sessJson?.user?.role === "ADMIN") verifiedRole = "ADMIN";
  } catch {
    // Fall back cleanly to default USER navigation if session fetch fails
  }
  const defaultDest = verifiedRole === "ADMIN" ? "/admin" : "/dashboard";
  const candidate = resolvePostAuthDestination(searchParams, defaultDest);
  return verifiedRole !== "ADMIN" && candidate.startsWith("/admin") ? "/dashboard" : candidate;
}
