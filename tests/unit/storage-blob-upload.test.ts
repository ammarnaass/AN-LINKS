import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

const { mockPut, mockGetSession } = vi.hoisted(() => ({
  mockPut: vi.fn(),
  mockGetSession: vi.fn(),
}));

vi.mock("@vercel/blob", () => ({ put: mockPut }));
vi.mock("next-auth", () => ({ getServerSession: mockGetSession }));
vi.mock("@/features/auth/server", () => ({ authOptions: {} }));
vi.mock("@/shared/lib/request-security", () => ({
  enforceSameOrigin: vi.fn().mockReturnValue(null),
}));
vi.mock("@/shared/lib/rate-limiter", () => ({
  enforceRateLimitAsync: vi.fn().mockResolvedValue(null),
}));

import {
  StorageNotConfiguredError,
  uploadProcessedImage,
} from "@/shared/lib/storage";
import { POST as uploadPost } from "@/app/api/upload/route";

describe("Vercel Blob image upload storage", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
    delete process.env.S3_ENDPOINT;
    delete process.env.S3_BUCKET;
    delete process.env.S3_ACCESS_KEY_ID;
    delete process.env.S3_SECRET_ACCESS_KEY;
    delete process.env.BLOB_READ_WRITE_TOKEN;
    delete process.env.VERCEL;
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("uploads processed image to Vercel Blob when BLOB_READ_WRITE_TOKEN is set and S3 is absent", async () => {
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test_token";
    mockPut.mockResolvedValue({
      url: "https://anlinks.public.blob.vercel-storage.com/avatars/avatar-123.webp",
    });

    const buf = Buffer.from("webp-bytes");
    const res = await uploadProcessedImage(buf, "avatar-123.webp", "image/webp");

    expect(mockPut).toHaveBeenCalledWith("avatars/avatar-123.webp", buf, {
      access: "public",
      contentType: "image/webp",
      addRandomSuffix: true,
    });
    expect(res).toEqual({
      url: "https://anlinks.public.blob.vercel-storage.com/avatars/avatar-123.webp",
      provider: "vercel-blob",
    });
  });

  it("throws StorageNotConfiguredError in production when neither S3 nor Blob is configured", async () => {
    await expect(
      uploadProcessedImage(Buffer.from("webp-bytes"), "avatar-123.webp", "image/webp")
    ).rejects.toThrow(StorageNotConfiguredError);
  });

  it("returns 503 with localized Arabic message from POST /api/upload when storage is unconfigured", async () => {
    mockGetSession.mockResolvedValue({ user: { id: "user-1" } });
    // Minimal valid 1x1 PNG
    const pngBase64 =
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
    const pngFile = new File([Buffer.from(pngBase64, "base64")], "tiny.png", {
      type: "image/png",
    });
    const formData = new FormData();
    formData.append("file", pngFile);
    const req = new NextRequest("http://localhost:3000/api/upload?purpose=avatar", {
      method: "POST",
      body: formData,
      headers: { "accept-language": "ar" },
    });

    const res = await uploadPost(req);
    const json = await res.json();
    expect(res.status).toBe(503);
    expect(json.success).toBe(false);
    expect(json.error).toBe("خدمة تخزين الصور غير مهيأة حالياً على الخادم");
  });
});
