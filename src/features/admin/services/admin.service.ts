import { prisma } from "@/shared/db";
import type { AdminReportItem, AdminPlatformSettings } from "../types/admin.types";
import { getStatefulSettings, updateStatefulSettings } from "./admin.defaults";

export {
  getAdminUsersList,
  getPendingDeletionRequests,
  executeAccountDeletion,
  toggleUserSuspension,
  toggleUserRole,
} from "../server/admin-users.service";
export { getPlatformAnalyticsData } from "../server/admin-analytics.service";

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
