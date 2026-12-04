/** Syncs custom domain add/remove operations with the configured Vercel project when credentials are present. */
export async function syncVercelProjectDomain(
  domain: string,
  action: "add" | "remove"
): Promise<{ synced: boolean; reason?: string }> {
  const projectId = process.env.VERCEL_PROJECT_ID?.trim();
  const apiToken = process.env.VERCEL_API_TOKEN?.trim();
  if (!projectId || !apiToken) {
    return { synced: false };
  }

  const teamParam = process.env.VERCEL_TEAM_ID?.trim()
    ? `?teamId=${encodeURIComponent(process.env.VERCEL_TEAM_ID.trim())}`
    : "";

  try {
    const endpoint =
      action === "add"
        ? `https://api.vercel.com/v10/projects/${encodeURIComponent(projectId)}/domains${teamParam}`
        : `https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}/domains/${encodeURIComponent(domain)}${teamParam}`;

    const res = await fetch(endpoint, {
      method: action === "add" ? "POST" : "DELETE",
      signal: AbortSignal.timeout(4000),
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      ...(action === "add" ? { body: JSON.stringify({ name: domain }) } : {}),
    });
    if (!res.ok) {
      return { synced: false, reason: `VERCEL_HTTP_${res.status}` };
    }
    return { synced: true };
  } catch (err) {
    return { synced: false, reason: err instanceof Error ? err.message : "VERCEL_API_ERROR" };
  }
}
