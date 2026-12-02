import { prisma } from "@/shared/db";
import {
  AdminUsersQuery,
  AdminUserItem,
  AdminReportItem,
  AdminPlatformSettings,
  AdminAnalyticsData,
  AdminCreatorLeaderboardItem,
} from "../types/admin.types";
import {
  getStatefulSettings,
  updateStatefulSettings,
  statefulTransactions,
} from "./admin.defaults";

export async function getAdminUsersList(query: AdminUsersQuery = {}): Promise<AdminUserItem[]> {
  const { search, status } = query;
  const where: Record<string, unknown> = {};

  if (status === "active") where.isSuspended = false;
  if (status === "suspended") where.isSuspended = true;
  if (status === "admin") where.role = "ADMIN";

  const deletionRequestMap = new Map<string, string>();
  const auditClient = prisma.securityAuditLog as unknown as {
    findMany?: (args: unknown) => Promise<Array<{ userId: string; createdAt: Date }>>;
  };
  if (typeof auditClient?.findMany === "function") {
    const deletionLogs = await auditClient.findMany({
      where: { eventType: "ACCOUNT_DELETION_REQUESTED" },
      orderBy: { createdAt: "desc" },
      select: { userId: true, createdAt: true },
    });
    for (const log of deletionLogs) {
      if (!deletionRequestMap.has(log.userId)) {
        deletionRequestMap.set(log.userId, log.createdAt.toISOString());
      }
    }
  }
  if (status === "deletion_requested") {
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

  const users = await prisma.user.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      profile: true,
      _count: { select: { links: true } },
    },
  });

  const reports = await prisma.report.groupBy({
    by: ["username"],
    _count: { _all: true },
  });
  const reportCountMap = new Map(reports.map((r) => [r.username, r._count._all]));

  return users.map((u) => ({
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
  }));
}

export async function getPendingDeletionRequests() {
  const auditClient = prisma.securityAuditLog as unknown as {
    findMany?: (args: unknown) => Promise<Array<{ id: string; userId: string; createdAt: Date; details: unknown }>>;
  };
  if (typeof auditClient?.findMany !== "function") return [];

  const logs = await auditClient.findMany({
    where: { eventType: "ACCOUNT_DELETION_REQUESTED" },
    orderBy: { createdAt: "desc" },
    select: { id: true, userId: true, createdAt: true, details: true },
  });
  const seen = new Set<string>();
  return logs.filter((l) => {
    if (seen.has(l.userId)) return false;
    seen.add(l.userId);
    return true;
  });
}

export async function executeAccountDeletion(targetUserId: string, currentAdminId: string) {
  if (targetUserId === currentAdminId) {
    return { ok: false, status: 400, error: "لا يمكن للمشغّل حذف حسابه الشخصي" };
  }
  const user = await prisma.user.findUnique({ where: { id: targetUserId }, select: { id: true, email: true, username: true } });
  if (!user) {
    return { ok: false, status: 404, error: "المستخدم غير موجود" };
  }
  await prisma.$transaction(async (tx) => {
    // Delete AppointmentBooking rows referencing ConsultationService (onDelete: Restrict in schema)
    const services = await tx.consultationService?.findMany?.({
      where: { creatorId: targetUserId },
      select: { id: true },
    });
    if (Array.isArray(services) && services.length > 0) {
      await tx.appointmentBooking?.deleteMany?.({
        where: { serviceId: { in: services.map((s) => s.id) } },
      });
    }
    await tx.user.delete({ where: { id: targetUserId } });
  });
  const { markUserAuthStateInEdge } = await import("@/features/auth/server/session-revocation.service");
  await markUserAuthStateInEdge(targetUserId, { isDeleted: true, minIatMs: Date.now() }).catch(() => {});
  return { ok: true, status: 200, deletedUsername: user.username };
}

export async function toggleUserSuspension(
  targetUserId: string,
  isSuspended: boolean,
  currentAdminId: string
) {
  if (targetUserId === currentAdminId) {
    return { ok: false, status: 400, error: "لا يمكن للمشغّل إيقاف حسابه الشخصي" };
  }

  const user = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!user) {
    return { ok: false, status: 404, error: "المستخدم غير موجود" };
  }

  const updated = await prisma.user.update({
    where: { id: targetUserId },
    data: { isSuspended },
  });

  if (isSuspended) {
    await prisma.userSession?.updateMany?.({
      where: { userId: targetUserId, isActive: true },
      data: { isActive: false },
    }).catch(() => {});
  }
  const { markUserAuthStateInEdge } = await import("@/features/auth/server/session-revocation.service");
  await markUserAuthStateInEdge(targetUserId, {
    isSuspended,
    role: updated.role,
    minIatMs: isSuspended ? Date.now() : undefined,
  }).catch(() => {});

  return { ok: true, status: 200, user: updated };
}

export async function toggleUserRole(
  targetUserId: string,
  newRole: "ADMIN" | "USER",
  currentAdminId: string
) {
  if (targetUserId === currentAdminId) {
    return { ok: false, status: 400, error: "لا يمكن للمشغّل تغيير رتبة حسابه الشخصي" };
  }

  const user = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!user) {
    return { ok: false, status: 404, error: "المستخدم غير موجود" };
  }

  const updated = await prisma.user.update({
    where: { id: targetUserId },
    data: { role: newRole },
  });

  await prisma.userSession?.updateMany?.({
    where: { userId: targetUserId, isActive: true },
    data: { isActive: false },
  }).catch(() => {});
  const { markUserAuthStateInEdge } = await import("@/features/auth/server/session-revocation.service");
  await markUserAuthStateInEdge(targetUserId, {
    role: newRole,
    minIatMs: Date.now(),
  }).catch(() => {});

  return { ok: true, status: 200, user: updated };
}

export function getPlatformSettings(): AdminPlatformSettings {
  return getStatefulSettings();
}

export function updatePlatformSettings(
  partial: Partial<AdminPlatformSettings>
): { ok: boolean; settings: AdminPlatformSettings } {
  const updated = updateStatefulSettings(partial);
  return { ok: true, settings: updated };
}

async function syncMaintenanceStateToRedis(settings: AdminPlatformSettings): Promise<void> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!redisUrl || !redisToken) return;

  try {
    const payload = JSON.stringify({
      maintenanceMode: Boolean(settings.maintenanceMode),
      maintenanceMessage: settings.maintenanceMessage || "",
    });
    await fetch(`${redisUrl.replace(/\/$/, "")}/set/platform:maintenance`, {
      method: "POST",
      signal: AbortSignal.timeout(1200),
      headers: { Authorization: `Bearer ${redisToken}`, "Content-Type": "application/json" },
      body: payload,
    });
  } catch {
    // Silent fallback when Redis REST is unreachable
  }
}

let lastMaintenanceResyncAt = 0;

export async function getPlatformSettingsAsync(): Promise<AdminPlatformSettings> {
  const base = getStatefulSettings();
  const dbModel = (prisma as unknown as {
    platformSetting?: { findUnique?: (args: unknown) => Promise<Record<string, unknown> | null> };
  }).platformSetting;

  if (typeof dbModel?.findUnique === "function") {
    try {
      const row = await dbModel.findUnique({ where: { id: "global" } });
      if (row) {
        const nextSettings = updateStatefulSettings({
          siteName: typeof row.siteName === "string" ? row.siteName : base.siteName,
          supportEmail: typeof row.supportEmail === "string" ? row.supportEmail : base.supportEmail,
          canonicalDomain: typeof row.canonicalDomain === "string" ? row.canonicalDomain : base.canonicalDomain,
          maintenanceMode: typeof row.maintenanceMode === "boolean" ? row.maintenanceMode : base.maintenanceMode,
          maintenanceMessage:
            typeof row.maintenanceMessage === "string" ? row.maintenanceMessage : base.maintenanceMessage,
          allowRegistration:
            typeof row.allowRegistration === "boolean" ? row.allowRegistration : base.allowRegistration,
          rateLimitMaxAttempts:
            typeof row.rateLimitMaxAttempts === "number" ? row.rateLimitMaxAttempts : base.rateLimitMaxAttempts,
        });
        if (nextSettings.maintenanceMode && Date.now() - lastMaintenanceResyncAt > 30_000) {
          lastMaintenanceResyncAt = Date.now();
          void syncMaintenanceStateToRedis(nextSettings);
        }
        return nextSettings;
      }
    } catch {
      // Fallback cleanly to in-memory runtime defaults
    }
  }
  return base;
}

export async function updatePlatformSettingsAsync(
  partial: Partial<AdminPlatformSettings>
): Promise<{ ok: boolean; settings: AdminPlatformSettings }> {
  const updated = updateStatefulSettings(partial);
  const dbModel = (prisma as unknown as {
    platformSetting?: { upsert?: (args: unknown) => Promise<Record<string, unknown>> };
  }).platformSetting;

  if (typeof dbModel?.upsert === "function") {
    try {
      await dbModel.upsert({
        where: { id: "global" },
        create: {
          id: "global",
          siteName: updated.siteName,
          supportEmail: updated.supportEmail,
          canonicalDomain: updated.canonicalDomain,
          maintenanceMode: updated.maintenanceMode,
          maintenanceMessage: updated.maintenanceMessage,
          allowRegistration: updated.allowRegistration,
          rateLimitMaxAttempts: updated.rateLimitMaxAttempts,
        },
        update: {
          siteName: updated.siteName,
          supportEmail: updated.supportEmail,
          canonicalDomain: updated.canonicalDomain,
          maintenanceMode: updated.maintenanceMode,
          maintenanceMessage: updated.maintenanceMessage,
          allowRegistration: updated.allowRegistration,
          rateLimitMaxAttempts: updated.rateLimitMaxAttempts,
        },
      });
    } catch {
      // Retain in-memory runtime settings when DB unavailable
    }
  }

  await syncMaintenanceStateToRedis(updated);
  return { ok: true, settings: updated };
}

export async function getPlatformAnalyticsData(): Promise<AdminAnalyticsData> {
  const [totalUsers, activeUsers, totalLinks, clickAgg, viewAgg] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { isSuspended: false } }),
    prisma.link.count(),
    prisma.dailyLinkStat.aggregate({ _sum: { clicks: true } }),
    prisma.dailyProfileStat.aggregate({ _sum: { views: true } }),
  ]);

  const totalPlatformClicks = clickAgg._sum.clicks || 0;
  const totalPlatformViews = viewAgg._sum.views || 0;

  // Generate 14-day date buckets with real Prisma activity
  const rangeDays = 14;
  const sinceDate = new Date();
  sinceDate.setDate(sinceDate.getDate() - rangeDays);

  const [recentViews, recentClicks] = await Promise.all([
    prisma.dailyProfileStat.findMany({
      where: { date: { gte: sinceDate } },
    }),
    prisma.dailyLinkStat.findMany({
      where: { date: { gte: sinceDate } },
    }),
  ]);

  const dates = Array.from({ length: rangeDays }).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (rangeDays - 1 - i));
    return {
      iso: d.toISOString().split("T")[0],
      label: d.toLocaleDateString("ar-SA", { month: "short", day: "numeric" }),
    };
  });

  const chartData = dates.map((d) => {
    const viewsForDay = recentViews
      .filter((v) => v.date.toISOString().startsWith(d.iso))
      .reduce((sum, curr) => sum + curr.views, 0);
    const clicksForDay = recentClicks
      .filter((c) => c.date.toISOString().startsWith(d.iso))
      .reduce((sum, curr) => sum + curr.clicks, 0);

    return {
      date: d.label,
      revenue: 0,
      users: 0,
      clicks: clicksForDay,
    };
  });

  const creators = await prisma.user.findMany({
    take: 5,
    orderBy: { createdAt: "desc" },
    include: {
      profile: true,
      _count: { select: { links: true } },
    },
  });

  const topCreators: AdminCreatorLeaderboardItem[] = creators.map((c) => ({
    id: c.id,
    username: c.username,
    displayName: c.profile?.displayName ?? c.username,
    avatarUrl: c.profile?.avatarUrl ?? undefined,
    linksCount: c._count.links,
    viewsCount: 0,
    revenue: 0,
  }));

  const mrr = statefulTransactions.reduce((acc, curr) => acc + curr.amount, 0);

  return {
    mrr,
    mrrGrowthRate: 0,
    totalUsers,
    activeUsers,
    proSubscribersCount: 0,
    totalPlatformClicks,
    totalPlatformViews,
    totalLinks,
    chartData,
    topCreators,
    recentTransactions: statefulTransactions,
  };
}

export async function getAdminReports(statusFilter?: string): Promise<AdminReportItem[]> {
  const where = statusFilter ? { status: statusFilter } : {};
  const reports = await prisma.report.findMany({
    where,
    orderBy: { createdAt: "desc" },
  });

  return reports.map((r) => ({
    id: r.id,
    username: r.username,
    reason: r.reason,
    details: r.details,
    reporterIp: r.reporterIp,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function updateReportStatus(reportId: string, status: "RESOLVED" | "DISMISSED") {
  const report = await prisma.report.findUnique({ where: { id: reportId } });
  if (!report) {
    return { ok: false, status: 404, error: "البلاغ غير موجود" };
  }

  const updated = await prisma.report.update({
    where: { id: reportId },
    data: { status },
  });

  return { ok: true, status: 200, report: updated };
}
