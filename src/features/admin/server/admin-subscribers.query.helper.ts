import type { AdminSubscribersQuery } from "../types/admin.types";

export function resolveAdminSubscribersPagination(query: AdminSubscribersQuery) {
  const page = Math.max(1, Math.floor(Number(query.page) || 1));
  const pageSize = Math.min(200, Math.max(1, Math.floor(Number(query.pageSize) || 50)));
  return { page, pageSize, skip: (page - 1) * pageSize };
}

export function buildAdminSubscribersWhere(
  query: AdminSubscribersQuery,
  now: Date
): Record<string, unknown> {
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
  return where;
}
