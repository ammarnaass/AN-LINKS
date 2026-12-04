import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "node:fs/promises";
import { uploadPrivateVaultObject, readPrivateVaultObject } from "@/shared/lib/storage";

describe("Private Vault Storage Guard", () => {
  const envSnapshot = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env = { ...envSnapshot };
    delete process.env.S3_ENDPOINT;
    delete process.env.S3_BUCKET;
    delete process.env.S3_ACCESS_KEY_ID;
    delete process.env.S3_SECRET_ACCESS_KEY;
    delete process.env.VERCEL;
  });

  afterEach(() => {
    process.env = { ...envSnapshot };
    vi.unstubAllGlobals();
  });

  it("throws in NODE_ENV=production when S3/R2 is unconfigured", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";

    await expect(
      uploadPrivateVaultObject(Buffer.from("secret"), "vault/c1/file.pdf", "application/pdf")
    ).rejects.toThrow(/S3\/R2/);
  });

  it("throws when VERCEL=1 and S3/R2 is unconfigured", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "test";
    process.env.VERCEL = "1";

    await expect(
      uploadPrivateVaultObject(Buffer.from("secret"), "vault/c1/file.pdf", "application/pdf")
    ).rejects.toThrow(/S3\/R2/);
  });

  it("falls back to local vault storage in non-production when S3 is unconfigured", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "development";
    const mkdirSpy = vi.spyOn(fs, "mkdir").mockResolvedValueOnce(undefined);
    const writeFileSpy = vi.spyOn(fs, "writeFile").mockResolvedValueOnce(undefined);

    await uploadPrivateVaultObject(Buffer.from("local-data"), "vault/c1/file.pdf", "application/pdf");

    expect(mkdirSpy).toHaveBeenCalledTimes(1);
    expect(writeFileSpy).toHaveBeenCalledWith(
      expect.stringContaining("storage/vault/vault/c1/file.pdf"),
      expect.any(Buffer)
    );
  });

  it("uploads to S3 in production when S3 configuration is present", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    process.env.S3_ENDPOINT = "https://r2.example.com";
    process.env.S3_BUCKET = "anlinks-vault";
    process.env.S3_ACCESS_KEY_ID = "ak_test";
    process.env.S3_SECRET_ACCESS_KEY = "sk_test";

    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await uploadPrivateVaultObject(Buffer.from("prod-data"), "vault/c1/file.pdf", "application/pdf");

    expect(fetchMock).toHaveBeenCalledWith(
      "https://r2.example.com/anlinks-vault/vault/c1/file.pdf",
      expect.objectContaining({ method: "PUT" })
    );
  });

  it("readPrivateVaultObject throws in NODE_ENV=production and VERCEL=1 when S3/R2 is unconfigured", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    await expect(readPrivateVaultObject("vault/c1/file.pdf")).rejects.toThrow(/S3\/R2/);

    (process.env as Record<string, string | undefined>).NODE_ENV = "test";
    process.env.VERCEL = "1";
    await expect(readPrivateVaultObject("vault/c1/file.pdf")).rejects.toThrow(/S3\/R2/);
  });

  it("readPrivateVaultObject falls back to local vault storage in non-production when S3 is unconfigured", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "development";
    const readFileSpy = vi.spyOn(fs, "readFile").mockResolvedValueOnce(Buffer.from("local-secret"));

    const buf = await readPrivateVaultObject("vault/c1/file.pdf");

    expect(buf?.toString("utf8")).toBe("local-secret");
    expect(readFileSpy).toHaveBeenCalledWith(expect.stringContaining("storage/vault/vault/c1/file.pdf"));
  });
});
