import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mockPrisma, mockGetSession, mockGetActiveSub } = vi.hoisted(() => ({
  mockPrisma: {
    link: { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn(), updateMany: vi.fn(), aggregate: vi.fn() },
    socialLink: { findMany: vi.fn(), deleteMany: vi.fn(), createMany: vi.fn() },
    platform: { findFirst: vi.fn() },
    userSubscription: { findUnique: vi.fn() },
    $transaction: vi.fn(),
  },
  mockGetSession: vi.fn(),
  mockGetActiveSub: vi.fn(),
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));
vi.mock("next-auth", () => ({ getServerSession: mockGetSession }));
vi.mock("@/features/settings/server/subscription.service", () => ({
  getActiveSubscription: mockGetActiveSub,
}));
vi.mock("@/shared/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/server")>();
  return { ...actual, getActiveSubscription: mockGetActiveSub };
});

import { GET as getLinks, POST as postLink, PUT as putLinks } from "@/app/api/links/route";
import { PATCH as patchLink } from "@/app/api/links/[id]/route";
import { parseSafeStyleField, MAX_BATCH_LINKS } from "@/features/links/server/link-validation.helper";

describe("Phase 27 Links & Main Dashboard Hardening Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({ user: { id: "user_1" } });
  });

  it("blocks POST /api/links with 403 when creator reaches maxLinks quota", async () => {
    mockGetActiveSub.mockResolvedValue({
      quotas: { links: { used: 10, max: 10 }, socials: { used: 2, max: 20 } },
    });

    const req = new NextRequest("http://localhost:3000/api/links", {
      method: "POST",
      body: JSON.stringify({ title: "New Link", url: "https://example.com" }),
    });
    const res = await postLink(req);
    expect(res.status).toBe(403);
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it("rejects oversized PUT /api/links batch payloads over MAX_BATCH_LINKS", async () => {
    const oversizedLinks = Array.from({ length: MAX_BATCH_LINKS + 1 }, (_, i) => ({
      id: `l_${i}`,
      position: i,
    }));
    const req = new NextRequest("http://localhost:3000/api/links", {
      method: "PUT",
      body: JSON.stringify({ links: oversizedLinks }),
    });
    const res = await putLinks(req);
    expect(res.status).toBe(400);
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it("enforces socials quota on PUT /api/links and caches platform lookups", async () => {
    mockGetActiveSub.mockResolvedValue({
      quotas: { links: { used: 2, max: 10 }, socials: { used: 1, max: 2 } },
    });

    const overReq = new NextRequest("http://localhost:3000/api/links", {
      method: "PUT",
      body: JSON.stringify({
        socials: [
          { network: "youtube", url: "https://youtube.com/@a" },
          { network: "github", url: "https://github.com/a" },
          { network: "x", url: "https://x.com/a" },
        ],
      }),
    });
    const overRes = await putLinks(overReq);
    expect(overRes.status).toBe(403);

    mockPrisma.platform.findFirst.mockResolvedValue({ id: "plat_yt" });
    mockPrisma.$transaction.mockResolvedValue([]);
    mockPrisma.socialLink.findMany.mockResolvedValue([]);

    const okReq = new NextRequest("http://localhost:3000/api/links", {
      method: "PUT",
      body: JSON.stringify({
        socials: [
          { network: "youtube", url: "https://youtube.com/@a" },
          { network: "youtube", url: "https://youtube.com/@b" },
        ],
      }),
    });
    const okRes = await putLinks(okReq);
    expect(okRes.status).toBe(200);
    expect(mockPrisma.platform.findFirst).toHaveBeenCalledTimes(1);
  });

  it("rejects dangerous style strings in PATCH /api/links/[id] and parseSafeStyleField", async () => {
    expect(parseSafeStyleField("#fff; background:url(javascript:alert(1))").valid).toBe(false);
    expect(parseSafeStyleField("#10b981").valid).toBe(true);

    mockPrisma.link.findFirst.mockResolvedValue({ id: "l1", userId: "user_1", type: "LINK" });
    const req = new NextRequest("http://localhost:3000/api/links/l1", {
      method: "PATCH",
      body: JSON.stringify({ customBgColor: "red; expression(alert(1))" }),
    });
    const res = await patchLink(req, { params: Promise.resolve({ id: "l1" }) });
    expect(res.status).toBe(400);
  });

  it("returns platform DTO consistently in GET /api/links socials", async () => {
    mockPrisma.link.findMany.mockResolvedValue([]);
    mockPrisma.socialLink.findMany.mockResolvedValue([
      {
        id: "s1",
        network: "youtube",
        url: "https://youtube.com/@ammar",
        position: 0,
        platformId: "plat_yt",
        platform: {
          id: "plat_yt",
          slug: "youtube",
          nameAr: "يوتيوب",
          nameEn: "YouTube",
          category: "video",
          defaultIcon: "youtube",
          brandColor: "#ff0000",
          domainPattern: "youtube.com",
          urlPlaceholder: "https://youtube.com/@",
          isEnabled: true,
          isVerified: true,
          sortOrder: 1,
        },
      },
    ]);

    const res = await getLinks(new NextRequest("http://localhost:3000/api/links"));
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.socials[0].platform.slug).toBe("youtube");
  });
});
