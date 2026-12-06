import { describe, it, expect } from "vitest";
import { prisma } from "@/shared/db";
import {
  getPlatformSettings,
  updatePlatformSettings,
  getPlatformAnalyticsData,
  toggleUserRole,
} from "@/features/admin/server";

describe("Admin Enterprise Suite Integration (v3.1.0)", () => {
  it("1. should fetch platform analytics data including MRR, SVG chart points, and top creators", async () => {
    const analytics = await getPlatformAnalyticsData();

    expect(analytics).toBeDefined();
    expect(typeof analytics.mrr).toBe("number");
    expect(analytics.totalUsers).toBeGreaterThan(0);
    expect(analytics.chartData.length).toBe(14);
    expect(analytics.chartData[0]).toHaveProperty("revenue");
    expect(analytics.chartData[0]).toHaveProperty("users");
    expect(analytics.chartData[0]).toHaveProperty("clicks");

    expect(Array.isArray(analytics.topCreators)).toBe(true);
    expect(Array.isArray(analytics.recentTransactions)).toBe(true);
  }, 20_000);

  it("2. should retrieve platform settings without hardcoded static gateways or pricing", () => {
    const settings = getPlatformSettings();

    expect(settings).toBeDefined();
    expect(settings.siteName).toBe("AN LINKS");
    expect(settings.canonicalDomain).toBe("anlinks.dev");
    expect(settings.allowRegistration).toBe(true);
    expect(settings.rateLimitMaxAttempts).toBeGreaterThanOrEqual(1);
    expect("pricing" in settings).toBe(false);
    expect("gateways" in settings).toBe(false);
  });

  it("3. should update platform settings and persist modifications", () => {
    const updateRes = updatePlatformSettings({
      siteName: "روابط بلس الفاخرة | AN LINKS+",
      maintenanceMode: true,
    });

    expect(updateRes.ok).toBe(true);
    expect(updateRes.settings.siteName).toBe("روابط بلس الفاخرة | AN LINKS+");
    expect(updateRes.settings.maintenanceMode).toBe(true);

    const fetched = getPlatformSettings();
    expect(fetched.siteName).toBe("روابط بلس الفاخرة | AN LINKS+");
    expect(fetched.maintenanceMode).toBe(true);

    updatePlatformSettings({
      siteName: "AN LINKS",
      maintenanceMode: false,
    });
  });

  it("4. should upgrade a client user to ADMIN and verify in database", async () => {
    const client = await prisma.user.findUnique({ where: { username: "faisal_client" } });
    const admin = await prisma.user.findUnique({ where: { username: "sysadmin" } });
    expect(client).toBeDefined();
    expect(admin).toBeDefined();

    const promoteRes = await toggleUserRole(client!.id, "ADMIN", admin!.id);
    expect(promoteRes.ok).toBe(true);
    expect(promoteRes.user?.role).toBe("ADMIN");

    const updatedDbUser = await prisma.user.findUnique({ where: { id: client!.id } });
    expect(updatedDbUser?.role).toBe("ADMIN");

    const demoteRes = await toggleUserRole(client!.id, "USER", admin!.id);
    expect(demoteRes.ok).toBe(true);
    expect(demoteRes.user?.role).toBe("USER");

    const finalDbUser = await prisma.user.findUnique({ where: { id: client!.id } });
    expect(finalDbUser?.role).toBe("USER");
  }, 20_000);

  it("5. should prevent an admin from modifying their own role (self-demotion protection)", async () => {
    const admin = await prisma.user.findUnique({ where: { username: "sysadmin" } });
    expect(admin).toBeDefined();

    const selfDemoteRes = await toggleUserRole(admin!.id, "USER", admin!.id);
    expect(selfDemoteRes.ok).toBe(false);
    expect(selfDemoteRes.status).toBe(400);
    expect(selfDemoteRes.error).toBe("لا يمكن للمشغّل تغيير رتبة حسابه الشخصي");
  }, 20_000);
});
