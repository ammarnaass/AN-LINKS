import { prisma } from "@/shared/db";

/**
 * Resolves either a Platform CUID (`id`) or `slug` (e.g. "youtube") into a verified Platform.id.
 * Prevents PostgreSQL FK constraint errors (P2003) when client forms pass platform slugs.
 */
export async function resolvePlatformIdFromInput(
  rawInput?: string | null,
  dbClient: typeof prisma = prisma
): Promise<string | null> {
  const clean = typeof rawInput === "string" ? rawInput.trim() : "";
  if (!clean) return null;

  const platform = await dbClient.platform.findFirst({
    where: { OR: [{ id: clean }, { slug: clean }] },
    select: { id: true },
  });

  return platform?.id ?? null;
}

export async function resolvePlatformIdCached(
  rawInput: string | null | undefined,
  cache: Map<string, string | null>,
  dbClient: typeof prisma = prisma
): Promise<string | null> {
  const clean = typeof rawInput === "string" ? rawInput.trim() : "";
  if (!clean) return null;
  if (cache.has(clean)) return cache.get(clean) ?? null;

  const resolved = await resolvePlatformIdFromInput(clean, dbClient);
  cache.set(clean, resolved);
  return resolved;
}

/** Return all enabled social/link platforms sorted by admin sortOrder. */
export async function listEnabledPlatforms() {
  return prisma.platform.findMany({
    where: { isEnabled: true },
    orderBy: { sortOrder: "asc" },
  });
}
