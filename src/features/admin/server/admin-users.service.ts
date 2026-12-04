import { prisma } from "@/shared/db";
import type {
  AdminUsersQuery,
  AdminUserItem,
  AdminUsersListResult,
} from "../types/admin.types";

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

  const [users, countedUsers] = await Promise.all([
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
  ]);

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
  const user = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, email: true, username: true },
  });
  if (!user) {
    return { ok: false, status: 404, error: "المستخدم غير موجود" };
  }
  await prisma.$transaction(async (tx) => {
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
  const { markUserAuthStateInEdge } = await import(
    "@/features/auth/server/session-revocation.service"
  );
  await markUserAuthStateInEdge(targetUserId, { isDeleted: true, minIatMs: Date.now() }).catch(
    () => {}
  );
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
    await prisma.userSession
      ?.updateMany?.({
        where: { userId: targetUserId, isActive: true },
        data: { isActive: false },
      })
      .catch(() => {});
  }
  const { markUserAuthStateInEdge } = await import(
    "@/features/auth/server/session-revocation.service"
  );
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

  await prisma.userSession
    ?.updateMany?.({
      where: { userId: targetUserId, isActive: true },
      data: { isActive: false },
    })
    .catch(() => {});
  const { markUserAuthStateInEdge } = await import(
    "@/features/auth/server/session-revocation.service"
  );
  await markUserAuthStateInEdge(targetUserId, {
    role: newRole,
    minIatMs: Date.now(),
  }).catch(() => {});

  return { ok: true, status: 200, user: updated };
}
