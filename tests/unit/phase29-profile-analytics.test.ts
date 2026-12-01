import { describe, expect, it, vi, beforeEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";

const { mockPrisma, mockGetSession } = vi.hoisted(() => ({
  mockPrisma: {
    profile: { upsert: vi.fn() },
  },
  mockGetSession: vi.fn(),
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));
vi.mock("next-auth", () => ({ getServerSession: mockGetSession }));

import { PATCH as patchProfile } from "@/app/api/profile/route";

describe("Phase 29 Profile Validation & Analytics Export Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({ user: { id: "u_1", name: "Ammar" } });
  });

  it("rejects dangerous avatarUrl schemes in PATCH /api/profile", async () => {
    const req = new NextRequest("http://localhost:3000/api/profile", {
      method: "PATCH",
      body: JSON.stringify({ avatarUrl: "javascript:alert(1)" }),
    });
    const res = await patchProfile(req);
    expect(res.status).toBe(400);
    expect(mockPrisma.profile.upsert).not.toHaveBeenCalled();
  });

  it("rejects malformed tracking pixel IDs in PATCH /api/profile", async () => {
    const req = new NextRequest("http://localhost:3000/api/profile", {
      method: "PATCH",
      body: JSON.stringify({ metaPixelId: "<script>alert(1)</script>" }),
    });
    const res = await patchProfile(req);
    expect(res.status).toBe(400);
    expect(mockPrisma.profile.upsert).not.toHaveBeenCalled();
  });

  it("accepts valid /uploads/ avatarUrl and well-formed pixel IDs in PATCH /api/profile", async () => {
    mockPrisma.profile.upsert.mockResolvedValue({ id: "p1", avatarUrl: "/uploads/avatar.webp" });

    const req = new NextRequest("http://localhost:3000/api/profile", {
      method: "PATCH",
      body: JSON.stringify({
        avatarUrl: "/uploads/avatar-123.webp",
        googleAnalyticsId: "G-123ABC45",
        avatarBorderColor: "#10b981",
      }),
    });
    const res = await patchProfile(req);
    expect(res.status).toBe(200);
    expect(mockPrisma.profile.upsert).toHaveBeenCalledTimes(1);
  });

  it("forwards selected range query param in AnalyticsPage CSV export", () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/(dashboard)/dashboard/analytics/page.tsx"),
      "utf8"
    );
    expect(src).toContain("/api/analytics/export?range=${range}");
    expect(src).toContain("fetchError");
  });
});
