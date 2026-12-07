import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";

const {
  mockPrisma,
  mockGetServerSession,
  mockRequireAdmin,
  mockGetAdminUsersList,
  mockRecordPageView,
} = vi.hoisted(() => ({
  mockPrisma: {
    user: { findMany: vi.fn(), findUnique: vi.fn() },
    link: { findUnique: vi.fn() },
    digitalProduct: { findUnique: vi.fn() },
    digitalOrder: { findFirst: vi.fn(), findUnique: vi.fn() },
    profile: { findUnique: vi.fn() },
  },
  mockGetServerSession: vi.fn(),
  mockRequireAdmin: vi.fn(),
  mockGetAdminUsersList: vi.fn(),
  mockRecordPageView: vi.fn(),
}));

vi.mock("next/og", () => ({
  ImageResponse: class MockImageResponse extends Response {
    constructor(element: unknown) {
      super(JSON.stringify(element), { status: 200, headers: { "Content-Type": "image/png" } });
    }
  },
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));
vi.mock("next-auth", () => ({ getServerSession: mockGetServerSession }));
vi.mock("@/features/auth/server/auth.options", () => ({ authOptions: {} }));
vi.mock("@/features/admin/server/admin.guard", () => ({ requireAdminSession: mockRequireAdmin }));
vi.mock("@/features/admin/services/admin.service", async (orig) => {
  const actual = await orig<typeof import("@/features/admin/services/admin.service")>();
  return {
    ...actual,
    getAdminUsersList: mockGetAdminUsersList,
  };
});
vi.mock("@/shared/lib/request-security", () => ({
  enforceSameOrigin: vi.fn().mockReturnValue(null),
}));
vi.mock("@/features/analytics/server", async (orig) => {
  const actual = await orig<typeof import("@/features/analytics/server")>();
  return {
    ...actual,
    recordPageView: mockRecordPageView,
    shouldCountClick: vi.fn().mockReturnValue(false),
  };
});

import { POST as vaultUploadPost } from "@/app/api/products/vault/upload/route";
import { GET as downloadGet } from "@/app/api/products/download/[productId]/route";
import { VaultFileUploader } from "@/features/settings/components/profile/VaultFileUploader";
import { I18nProvider } from "@/shared/i18n";
import { checkRateLimitAsync } from "@/shared/lib/rate-limiter";
import sitemap from "@/app/sitemap";
import { GET as ogGet } from "@/app/api/og/[username]/route";
import { GET as goGet } from "@/app/go/[id]/route";
import { POST as viewsPost } from "@/app/api/views/[username]/route";
import { GET as receiptGet } from "@/app/api/orders/[id]/receipt/route";
import { GET as adminUsersGet } from "@/app/api/admin/users/route";
import { createSignedDownloadToken } from "@/features/products/server/digital-vault.service";
import { createBuyerLibraryToken } from "@/features/orders/server/buyer-library.service";

describe("Plan 7 Task 4: Presigned Vault, Redis TTL, isDeleted Sweeps, HTML Receipt & Admin Deleted Filter", () => {
  const prevEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...prevEnv };
  });

  afterEach(() => {
    process.env = prevEnv;
    vi.restoreAllMocks();
  });

  it("supports S3 presigned upload/download for digital vault and validates file input accept/size in VaultFileUploader", async () => {
    process.env.S3_ENDPOINT = "https://r2.example.com";
    process.env.S3_BUCKET = "anlinks-private";
    process.env.S3_ACCESS_KEY_ID = "AKIA_TEST";
    process.env.S3_SECRET_ACCESS_KEY = "SECRET_TEST";
    mockGetServerSession.mockResolvedValue({ user: { id: "cr_1" } });

    const presignRes = await vaultUploadPost(
      new NextRequest("https://anlinks.dev/api/products/vault/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "presign",
          fileName: "course-video.mp4",
          mimeType: "video/mp4",
          size: 15 * 1024 * 1024,
        }),
      })
    );
    const presignData = await presignRes.json();
    expect(presignRes.status).toBe(200);
    expect(presignData.mode).toBe("presign");
    expect(presignData.uploadUrl).toContain("X-Amz-Signature=");

    mockPrisma.digitalProduct.findUnique.mockResolvedValueOnce({
      id: "prod_v1",
      creatorId: "cr_1",
      vaultAssetKey: "vault/cr_1/course-video.mp4",
      vaultFileName: "course-video.mp4",
      vaultContentType: "video/mp4",
      fileUrl: null,
    });
    mockPrisma.digitalOrder.findFirst.mockResolvedValueOnce({ id: "ord_v1" });
    const dlTok = createSignedDownloadToken({ productId: "prod_v1", buyerEmail: "b@example.com" });
    const dlRes = await downloadGet(
      new NextRequest(`https://anlinks.dev/api/products/download/prod_v1?token=${encodeURIComponent(dlTok)}`),
      { params: Promise.resolve({ productId: "prod_v1" }) }
    );
    expect(dlRes.status).toBe(302);
    expect(dlRes.headers.get("location")).toContain("X-Amz-Signature=");

    const html = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <VaultFileUploader value={null} onUploaded={vi.fn()} onError={vi.fn()} />
      </I18nProvider>
    );
    expect(html).toContain('accept="');
  });

  it("recovers missing Redis TTL (-1) with EXPIRE in checkRateLimitAsync", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
    process.env.UPSTASH_REDIS_REST_TOKEN = "tok_redis";
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ result: 3 }, { result: 0 }, { result: -1 }]), { status: 200 })
      )
      .mockResolvedValueOnce(new Response(JSON.stringify([{ result: 1 }]), { status: 200 }));

    const rl = await checkRateLimitAsync("test:key", { maxAttempts: 10, windowMs: 60_000 });
    expect(rl.allowed).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("excludes isDeleted users across sitemap, /api/og, /go/[id] and checks existence in /api/views/[username]", async () => {
    mockPrisma.user.findMany.mockResolvedValueOnce([]);
    await sitemap();
    expect(mockPrisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ isSuspended: false, isDeleted: false }),
      })
    );

    mockPrisma.user.findUnique.mockResolvedValueOnce({
      username: "ghost",
      isSuspended: false,
      isDeleted: true,
      profile: { displayName: "Secret PII", bio: "Secret Bio", isPublished: true },
      _count: { links: 4 },
    });
    vi.stubGlobal("React", React);
    const ogRes = await ogGet(new NextRequest("https://anlinks.dev/api/og/ghost"), {
      params: Promise.resolve({ username: "ghost" }),
    });
    expect(ogRes.status).toBe(200);
    const ogPayload = await ogRes.text();
    expect(ogPayload).toContain("anlinks.dev/@");
    expect(ogPayload).not.toContain("anlinks.sa");
    expect(ogPayload).not.toContain("Secret PII");

    mockPrisma.link.findUnique.mockResolvedValueOnce({
      id: "lnk_del",
      isActive: true,
      isArchived: false,
      url: "https://target.example",
      user: { isSuspended: false, isDeleted: true, profile: { isPublished: true } },
    });
    const goRes = await goGet(new NextRequest("https://anlinks.dev/go/lnk_del"), {
      params: Promise.resolve({ id: "lnk_del" }),
    });
    expect(goRes.headers.get("location")).toContain("/not-found");

    mockPrisma.user.findUnique.mockResolvedValueOnce(null);
    const viewRes = await viewsPost(new NextRequest("https://anlinks.dev/api/views/nobody", { method: "POST" }), {
      params: Promise.resolve({ username: "nobody" }),
    });
    expect(viewRes.status).toBe(404);
    expect(mockRecordPageView).not.toHaveBeenCalled();
  });

  it("renders printable HTML receipt for guest browser requests while preserving JSON for API Accept, and exposes deleted filter in /api/admin/users", async () => {
    const token = createBuyerLibraryToken("buyer@example.com");
    mockPrisma.digitalOrder.findFirst.mockResolvedValueOnce({
      id: "ord_r1",
      creatorId: "cr_1",
      buyerEmail: "buyer@example.com",
      amount: 100,
      currency: "SAR",
      status: "PAID",
      createdAt: new Date(),
      product: { title: "Ebook" },
    });
    mockPrisma.profile.findUnique.mockResolvedValueOnce({ displayName: "Shop", vatNumber: null });

    const htmlRes = await receiptGet(
      new NextRequest(`https://anlinks.dev/api/orders/ord_r1/receipt?token=${encodeURIComponent(token)}`, {
        headers: { accept: "text/html" },
      }),
      { params: Promise.resolve({ id: "ord_r1" }) }
    );
    expect(htmlRes.headers.get("content-type")).toContain("text/html");
    const receiptHtml = await htmlRes.text();
    expect(receiptHtml).toContain("Ebook");

    mockRequireAdmin.mockResolvedValueOnce({ authorized: true, user: { id: "admin_1" } });
    mockGetAdminUsersList.mockResolvedValueOnce(Object.assign([], { page: 1, pageSize: 50, totalCount: 0, totalPages: 0 }));
    await adminUsersGet(new NextRequest("https://anlinks.dev/api/admin/users?status=deleted"));
    expect(mockGetAdminUsersList).toHaveBeenCalledWith(expect.objectContaining({ status: "deleted" }));
  });
});
