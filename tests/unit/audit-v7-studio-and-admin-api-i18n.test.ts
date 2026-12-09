import fs from "node:fs";
import path from "node:path";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}));

vi.mock("@/shared/db", () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    link: { findMany: vi.fn() },
    digitalProduct: { findMany: vi.fn() },
    payoutRequest: { findMany: vi.fn() },
    appointmentBooking: { findMany: vi.fn() },
  },
}));

import { getServerSession } from "next-auth";
import { SESSION_VERIFIED_IN_JWT } from "@/features/auth/server/auth-constants";
import * as linksRoute from "@/app/api/links/route";
import * as analyticsRoute from "@/app/api/analytics/route";
import * as settingsProfileRoute from "@/app/api/settings/profile/route";
import * as adminPayoutsRoute from "@/app/api/admin/payouts/route";
import * as adminBookingsRoute from "@/app/api/admin/bookings/route";

function listApiRouteFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listApiRouteFiles(full));
    else if (entry.name.endsWith(".ts")) out.push(full);
  }
  return out;
}

describe("Audit v7 Task 3 — Studio, Settings & Admin API Localization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getServerSession).mockResolvedValue(null);
  });

  it("localizes unauthorized / error responses across Studio, Settings, and Admin routes in en/fr", async () => {
    const enLinks = await linksRoute.GET(
      new NextRequest("http://localhost:3000/api/links", {
        headers: { cookie: "NEXT_LOCALE=en" },
      })
    );
    expect(enLinks.status).toBe(401);
    expect((await enLinks.json()).error).toBe("Unauthorized");

    const frAnalytics = await analyticsRoute.GET(
      new NextRequest("http://localhost:3000/api/analytics", {
        headers: { cookie: "NEXT_LOCALE=fr" },
      })
    );
    expect(frAnalytics.status).toBe(401);
    expect((await frAnalytics.json()).error).toBe("Non autorisé");

    const enSettings = await settingsProfileRoute.GET(
      new NextRequest("http://localhost:3000/api/settings/profile", {
        headers: { cookie: "NEXT_LOCALE=en" },
      })
    );
    expect(enSettings.status).toBe(401);
    expect((await enSettings.json()).error).not.toMatch(/[\u0600-\u06FF]/);

    const frPayouts = await adminPayoutsRoute.GET(
      new NextRequest("http://localhost:3000/api/admin/payouts", {
        headers: { cookie: "NEXT_LOCALE=fr" },
      })
    );
    expect(frPayouts.status).toBe(401);
    expect((await frPayouts.json()).error).toBe("Non autorisé");

    vi.mocked(getServerSession).mockResolvedValueOnce({
      user: { id: "u1", role: "USER", sessionToken: "tok_1" },
      expires: "2099-01-01",
      [SESSION_VERIFIED_IN_JWT]: true,
    } as never);
    const enAdminBookings = await adminBookingsRoute.PATCH(
      new NextRequest("http://localhost:3000/api/admin/bookings", {
        method: "PATCH",
        headers: {
          cookie: "NEXT_LOCALE=en",
          "content-type": "application/json",
          origin: "http://localhost:3000",
          host: "localhost:3000",
        },
        body: JSON.stringify({}),
      })
    );
    expect(enAdminBookings.status).toBe(403);
    expect((await enAdminBookings.json()).error).toBe("Admin privileges required");
  });

  it("leaves zero hardcoded Arabic string literals in src/app/api/**/*.ts responses", () => {
    const apiRoot = path.resolve(process.cwd(), "src/app/api");
    const files = listApiRouteFiles(apiRoot);
    const offenders: string[] = [];

    for (const file of files) {
      const lines = fs.readFileSync(file, "utf8").split("\n");
      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i].trim();
        if (line.startsWith("//") || line.startsWith("*")) continue;
        if (
          /[\u0600-\u06FF]/.test(line) &&
          /(NextResponse\.json|safeApiErrorResponse|error\s*:|message\s*:)/.test(line)
        ) {
          offenders.push(`${path.relative(process.cwd(), file)}:${i + 1}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });
});
