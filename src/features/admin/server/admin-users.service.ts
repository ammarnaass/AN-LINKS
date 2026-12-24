import { prisma } from "@/shared/db";
import type {
  AdminUsersQuery,
  AdminUserItem,
  AdminUsersListResult,
} from "../types/admin.types";
import {
  executeAccountDeletion,
  toggleUserRole,
  toggleUserSuspension,
} from "./admin-user-actions.service";
import {
  buildUserSubscriptionSummary,
  type RawGrantRow,
  type RawSubRow,
} from "./admin-user-subscription.helper";

export { executeAccountDeletion, toggleUserSuspension, toggleUserRole };

const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 200;

export async function getAdminUsersList(
  query: AdminUsersQuery = {}
): Promise<AdminUsersListResult> {
  const { search, status } = query;
  const rawPage = Number(query.page);
  const rawPageSize = Number(query.pageSize);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const pageSize =
    Number.isFinite(rawPageSize) && rawPageSize >= 1
      ? Math.min(MAX_PAGE_SIZE, Math.floor(rawPageSize))
      : DEFAULT_PAGE_SIZE;
  const skip = (page - 1) * pageSize;

  const where: Record<string, unknown> = {
    isDeleted: (status as string | undefined) === "deleted",
  };
  if (status === "active") where.isSuspended = false;
  if (status === "suspended") where.isSuspended = true;
  if (status === "admin") where.role = "ADMIN";
  const now = new Date();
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

  const deletionRequestMap = new Map<string, string>();
  const auditClient = prisma.securityAuditLog as unknown as {
    findMany?: (args: unknown) => Promise<Array<{ userId: string; createdAt: Date }>>;
  };
  const loadDeletionLogs = async (userIds?: string[]) => {
    if (typeof auditClient?.findMany !== "function") return;
    const logs = await auditClient.findMany({
      where: { eventType: "ACCOUNT_DELETION_REQUESTED", ...(userIds ? { userId: { in: userIds } } : {}) },
      orderBy: { createdAt: "desc" },
      take: userIds ? Math.max(userIds.length * 2, 50) : 500,
      select: { userId: true, createdAt: true },
    });
    for (const log of logs) {
      if (!deletionRequestMap.has(log.userId)) deletionRequestMap.set(log.userId, log.createdAt.toISOString());
    }
  };
  if (status === "deletion_requested") {
    await loadDeletionLogs();
    where.id = { in: Array.from(deletionRequestMap.keys()) };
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

  const hasGrantsClient = typeof prisma.adminSubscriptionGrant?.findMany === "function";
  const hasSubsClient = typeof prisma.userSubscription?.findMany === "function";

  const [users, countedUsers, freePlan, grantRows, subRows] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take: pageSize,
      orderBy: { createdAt: "desc" },
      include: {
        profile: true,
        _count: { select: { links: true } },
      },
    }),
    typeof prisma.user?.count === "function"
      ? prisma.user.count({ where })
      : Promise.resolve(null),
    typeof prisma.subscriptionPlan?.findFirst === "function"
      ? prisma.subscriptionPlan.findFirst({ where: { slug: "free" }, select: { id: true, nameAr: true, nameEn: true } })
      : Promise.resolve(null),
    Promise.resolve([] as Array<RawGrantRow & { userId: string }>),
    Promise.resolve([] as Array<RawSubRow & { userId: string }>),
  ]);
  void grantRows;
  void subRows;

  const userIds = users.map((u) => u.id).filter(Boolean);
  const [userSubsList, userGrantsList] = userIds.length > 0
    ? await Promise.all([
        hasSubsClient
          ? prisma.userSubscription.findMany({
              where: { userId: { in: userIds } },
              include: { plan: { select: { id: true, slug: true, nameAr: true, nameEn: true, sortOrder: true } } },
            })
          : Promise.resolve([]),
        hasGrantsClient
          ? prisma.adminSubscriptionGrant.findMany({
              where: { userId: { in: userIds }, status: "ACTIVE", OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
              orderBy: { createdAt: "desc" },
              include: { plan: { select: { id: true, slug: true, nameAr: true, nameEn: true, sortOrder: true } } },
            })
          : Promise.resolve([]),
      ])
    : [[], []];

  const subByUser = new Map<string, RawSubRow>();
  for (const s of (userSubsList ?? []) as Array<RawSubRow & { userId: string }>) {
    if (s?.userId && s.plan && !subByUser.has(s.userId)) subByUser.set(s.userId, s);
  }
  const grantByUser = new Map<string, RawGrantRow>();
  for (const g of (userGrantsList ?? []) as Array<RawGrantRow & { userId: string }>) {
    if (g?.userId && g.plan && !grantByUser.has(g.userId)) grantByUser.set(g.userId, g);
  }
  if (status !== "deletion_requested" && userIds.length > 0) {
    await loadDeletionLogs(userIds);
  }
  const usernames = users.map((u) => u.username).filter(Boolean);
  const reports =
    usernames.length > 0 && typeof prisma.report?.groupBy === "function"
      ? await prisma.report.groupBy({
          by: ["username"],
          where: { username: { in: usernames } },
          _count: { _all: true },
        })
      : [];
  const reportCountMap = new Map(reports.map((r) => [r.username, r._count._all]));

  const items: AdminUserItem[] = users.map((u) => ({
    id: u.id,
    email: u.email,
    username: u.username,
    role: u.role,
    isSuspended: u.isSuspended,
    createdAt: u.createdAt.toISOString(),
    displayName: u.profile?.displayName ?? u.username,
    location: u.profile?.location ?? null,
    linksCount: u._count.links,
    reportsCount: reportCountMap.get(u.username) ?? 0,
    deletionRequestedAt: deletionRequestMap.get(u.id) ?? null,
    subscription: buildUserSubscriptionSummary(subByUser.get(u.id), grantByUser.get(u.id), freePlan, now),
  }));

  const totalCount = typeof countedUsers === "number" ? countedUsers : items.length;
  const totalPages = Math.ceil(totalCount / pageSize);

  return Object.assign(items, {
    items: [...items],
    page,
    pageSize,
    totalCount,
    totalPages,
  });
}

export async function getPendingDeletionRequests() {
  const auditClient = prisma.securityAuditLog as unknown as {
    findMany?: (
      args: unknown
    ) => Promise<Array<{ id: string; userId: string; createdAt: Date; details: unknown }>>;
  };
  if (typeof auditClient?.findMany !== "function") return [];

  const logs = await auditClient.findMany({
    where: { eventType: "ACCOUNT_DELETION_REQUESTED" },
    orderBy: { createdAt: "desc" },
    take: 500,
    select: { id: true, userId: true, createdAt: true, details: true },
  });
  const seen = new Set<string>();
  return logs.filter((l) => {
    if (seen.has(l.userId)) return false;
    seen.add(l.userId);
    return true;
  });
}
