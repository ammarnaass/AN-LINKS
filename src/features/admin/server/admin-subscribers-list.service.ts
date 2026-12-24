import { revalidatePath } from "next/cache";
import { prisma } from "@/shared/db";
import type {
  AdminSubscribersQuery,
  AdminSubscribersResult,
  AdminUserSubscriptionSummary,
} from "../types/admin.types";
import {
  buildUserSubscriptionSummary,
  type RawGrantRow,
  type RawSubRow,
} from "./admin-user-subscription.helper";

/** Reload a user's resolved effective subscription summary and revalidate their public bio route. */
export async function loadUserSummaryTx(
  userId: string,
  username: string
): Promise<AdminUserSubscriptionSummary> {
  const now = new Date();
  const [sub, grant, freePlan] = await Promise.all([
    prisma.userSubscription.findUnique({
      where: { userId },
      include: { plan: { select: { id: true, slug: true, nameAr: true, nameEn: true, sortOrder: true } } },
    }),
    prisma.adminSubscriptionGrant.findFirst({
      where: { userId, status: "ACTIVE", OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      orderBy: { createdAt: "desc" },
      include: { plan: { select: { id: true, slug: true, nameAr: true, nameEn: true, sortOrder: true } } },
    }),
    prisma.subscriptionPlan.findFirst({
      where: { slug: "free" },
      select: { id: true, nameAr: true, nameEn: true },
    }),
  ]);

  try {
    revalidatePath(`/${username}`);
  } catch {
    // Ignore outside Next runtime
  }
  return buildUserSubscriptionSummary(
    sub as RawSubRow | null,
    grant as RawGrantRow | null,
    freePlan,
    now
  );
}

/** Query paginated users and their effective subscription/grant summaries for the admin Subscribers tab. */
export async function listAdminUserSubscriptions(
  query: AdminSubscribersQuery = {}
): Promise<AdminSubscribersResult> {
  const page = Math.max(1, Math.floor(Number(query.page) || 1));
  const pageSize = Math.min(200, Math.max(1, Math.floor(Number(query.pageSize) || 50)));
  const skip = (page - 1) * pageSize;
  const now = new Date();

  const where: Record<string, unknown> = { isDeleted: false };
  const andFilters: Record<string, unknown>[] = [];
  if (query.search?.trim()) {
    const s = query.search.trim();
    andFilters.push({
      OR: [
        { username: { contains: s, mode: "insensitive" } },
        { email: { contains: s, mode: "insensitive" } },
        { profile: { displayName: { contains: s, mode: "insensitive" } } },
      ],
    });
  }

  const source = (query.source || "").toUpperCase();
  const planSlug = (query.planSlug || "").toLowerCase();
  const status = (query.status || "").toUpperCase();

  if (source === "ADMIN_GRANT") {
    andFilters.push({
      adminGrants: {
        some: {
          status: "ACTIVE",
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          ...(planSlug ? { plan: { slug: planSlug } } : {}),
        },
      },
    });
  } else if (source === "GATEWAY" || source === "MANUAL_ADMIN") {
    andFilters.push({
      subscriptions: {
        some: {
          gatewayCode: source === "MANUAL_ADMIN" ? "MANUAL_ADMIN" : { not: "MANUAL_ADMIN" },
          ...(planSlug ? { plan: { slug: planSlug } } : {}),
          ...(status && status !== "ALL" ? { status } : {}),
        },
      },
    });
  } else if (planSlug === "free") {
    andFilters.push({
      adminGrants: {
        none: {
          status: "ACTIVE",
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          plan: { slug: { not: "free" } },
        },
      },
      subscriptions: {
        none: {
          status: { in: ["ACTIVE", "TRIAL"] },
          OR: [{ billingCycle: "LIFETIME" }, { currentPeriodEnd: { gt: now } }],
          plan: { slug: { not: "free" } },
        },
      },
    });
  } else if (planSlug) {
    andFilters.push({
      OR: [
        { subscriptions: { some: { plan: { slug: planSlug }, ...(status && status !== "ALL" ? { status } : {}) } } },
        { adminGrants: { some: { status: "ACTIVE", OR: [{ expiresAt: null }, { expiresAt: { gt: now } }], plan: { slug: planSlug } } } },
      ],
    });
  } else if (status && status !== "ALL" && status !== "FREE") {
    andFilters.push({
      OR: [
        { subscriptions: { some: { status } } },
        ...(status === "ACTIVE" ? [{ adminGrants: { some: { status: "ACTIVE", OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] } } }] : []),
      ],
    });
  }
  if (andFilters.length > 0) {
    where.AND = andFilters;
  }

  // Run sequentially to avoid saturating Prisma pool limits under Fluid Compute bursts.
  const users = await prisma.user.findMany({
    where,
    skip,
    take: pageSize,
    orderBy: { createdAt: "desc" },
    include: {
      profile: { select: { displayName: true } },
      subscriptions: {
        take: 1,
        include: { plan: { select: { id: true, slug: true, nameAr: true, nameEn: true, sortOrder: true } } },
      },
      adminGrants: {
        where: { status: "ACTIVE", OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
        orderBy: { createdAt: "desc" },
        take: 1,
        include: { plan: { select: { id: true, slug: true, nameAr: true, nameEn: true, sortOrder: true } } },
      },
    },
  });

  const totalCount =
    page === 1 && users.length < pageSize
      ? users.length
      : await prisma.user.count({ where });

  const needsFreeFallback = users.some((u) => !u.subscriptions[0] && !u.adminGrants[0]);
  const freePlan = needsFreeFallback
    ? await prisma.subscriptionPlan.findFirst({
        where: { slug: "free" },
        select: { id: true, nameAr: true, nameEn: true },
      })
    : null;

  const items = users.map((u) => ({
    userId: u.id,
    username: u.username,
    email: u.email,
    displayName: u.profile?.displayName ?? u.username,
    role: u.role,
    isSuspended: u.isSuspended,
    subscription: buildUserSubscriptionSummary(
      u.subscriptions[0] as RawSubRow | undefined,
      u.adminGrants[0] as RawGrantRow | undefined,
      freePlan,
      now
    ),
  }));

  return {
    items,
    page,
    pageSize,
    totalCount,
    totalPages: Math.ceil(totalCount / pageSize),
  };
}
