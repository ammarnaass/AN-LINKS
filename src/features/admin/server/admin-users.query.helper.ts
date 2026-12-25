import { prisma } from "@/shared/db";
import type { AdminUsersQuery } from "../types/admin.types";

const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 200;

export function resolveAdminUsersPagination(query: AdminUsersQuery) {
  const rawPage = Number(query.page);
  const rawPageSize = Number(query.pageSize);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const pageSize =
    Number.isFinite(rawPageSize) && rawPageSize >= 1
      ? Math.min(MAX_PAGE_SIZE, Math.floor(rawPageSize))
      : DEFAULT_PAGE_SIZE;
  return { page, pageSize, skip: (page - 1) * pageSize };
}

export function buildAdminUsersWhere(query: AdminUsersQuery, now: Date): Record<string, unknown> {
  const { search, status } = query;
  const where: Record<string, unknown> = {
    isDeleted: (status as string | undefined) === "deleted",
  };
  if (status === "active") where.isSuspended = false;
  if (status === "suspended") where.isSuspended = true;
  if (status === "admin") where.role = "ADMIN";
  if (status === "pro") {
    where.OR = [
      {
        subscriptions: {
          some: {
            status: { in: ["ACTIVE", "TRIAL"] },
            OR: [{ billingCycle: "LIFETIME" }, { currentPeriodEnd: { gt: now } }],
            plan: { slug: { not: "free" } },
          },
        },
      },
      {
        adminGrants: {
          some: {
            status: "ACTIVE",
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
            plan: { slug: { not: "free" } },
          },
        },
      },
    ];
  }
  if (search?.trim()) {
    const s = search.trim();
    where.OR = [
      { username: { contains: s, mode: "insensitive" } },
      { email: { contains: s, mode: "insensitive" } },
      { profile: { displayName: { contains: s, mode: "insensitive" } } },
      { profile: { location: { contains: s, mode: "insensitive" } } },
    ];
  }
  return where;
}

export async function loadDeletionRequestMap(userIds?: string[]): Promise<Map<string, string>> {
  const deletionRequestMap = new Map<string, string>();
  const auditClient = prisma.securityAuditLog as unknown as {
    findMany?: (args: unknown) => Promise<Array<{ userId: string; createdAt: Date }>>;
  };
  if (typeof auditClient?.findMany !== "function") return deletionRequestMap;

  const logs = await auditClient.findMany({
    where: { eventType: "ACCOUNT_DELETION_REQUESTED", ...(userIds ? { userId: { in: userIds } } : {}) },
    orderBy: { createdAt: "desc" },
    take: userIds ? Math.max(userIds.length * 2, 50) : 500,
    select: { userId: true, createdAt: true },
  });
  for (const log of logs) {
    if (!deletionRequestMap.has(log.userId)) deletionRequestMap.set(log.userId, log.createdAt.toISOString());
  }
  return deletionRequestMap;
}
