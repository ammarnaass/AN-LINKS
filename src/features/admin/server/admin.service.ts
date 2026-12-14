import { prisma } from "@/shared/db";
import type { AdminReportItem, AdminPlatformSettings } from "../types/admin.types";
import { getStatefulSettings, updateStatefulSettings } from "../services/admin.defaults";
export {
  getPlatformSettingsAsync,
  updatePlatformSettingsAsync,
} from "@/shared/server";

export {
  getAdminUsersList,
  getPendingDeletionRequests,
  executeAccountDeletion,
  toggleUserSuspension,
  toggleUserRole,
} from "./admin-users.service";
export { getPlatformAnalyticsData } from "./admin-analytics.service";

export function getPlatformSettings(): AdminPlatformSettings {
  return getStatefulSettings();
}

export function updatePlatformSettings(
  partial: Partial<AdminPlatformSettings>
): { ok: boolean; settings: AdminPlatformSettings } {
  const updated = updateStatefulSettings(partial);
  return { ok: true, settings: updated };
}

export async function getAdminReports(statusFilter?: string, limit = 200): Promise<AdminReportItem[]> {
  const safeTake = Math.min(Math.max(1, Math.trunc(limit)), 500);
  const where = statusFilter ? { status: statusFilter } : {};
  const reports = await prisma.report.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: safeTake,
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
