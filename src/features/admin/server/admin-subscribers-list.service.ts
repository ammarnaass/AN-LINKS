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
import {
  buildAdminSubscribersWhere,
  resolveAdminSubscribersPagination,
} from "./admin-subscribers.query.helper";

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
  const { page, pageSize, skip } = resolveAdminSubscribersPagination(query);
  const now = new Date();
  const where = buildAdminSubscribersWhere(query, now);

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
