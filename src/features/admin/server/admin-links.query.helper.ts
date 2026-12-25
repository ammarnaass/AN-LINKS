import type { Prisma } from "@prisma/client";
import type { AdminLinksQuery } from "../types/admin.types";

export function resolveAdminLinksPagination(query: AdminLinksQuery) {
  const page = Math.max(1, query.page || 1);
  const limit = Math.max(1, Math.min(100, query.limit || 20));
  return { page, limit, skip: (page - 1) * limit };
}

export function buildAdminLinksWhere(query: AdminLinksQuery): Prisma.LinkWhereInput {
  const where: Prisma.LinkWhereInput = {};
  if (query.platformId && query.platformId !== "all") where.platformId = query.platformId;
  if (query.status === "active") {
    where.isActive = true;
    where.isArchived = false;
  } else if (query.status === "inactive") {
    where.isActive = false;
  } else if (query.status === "pinned") {
    where.isPinned = true;
  } else if (query.status === "archived") {
    where.isArchived = true;
  }

  if (query.search?.trim()) {
    const s = query.search.trim();
    where.OR = [
      { title: { contains: s, mode: "insensitive" } },
      { url: { contains: s, mode: "insensitive" } },
      { user: { username: { contains: s, mode: "insensitive" } } },
      { user: { email: { contains: s, mode: "insensitive" } } },
      { user: { profile: { displayName: { contains: s, mode: "insensitive" } } } },
    ];
  }
  return where;
}
