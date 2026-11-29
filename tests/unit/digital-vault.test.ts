import { describe, it, expect } from "vitest";
import {
  createSignedDownloadToken,
  verifySignedDownloadToken,
  createSignedDownloadUrl,
  validateDigitalAssetFile,
} from "@/features/products/server/digital-vault.service";

describe("Phase 12 Task 2: Signed Digital File Vault", () => {
  it("validates allowed digital asset mime types and max file size (25MB)", () => {
    expect(validateDigitalAssetFile("application/pdf", 1024 * 500)).toEqual({ valid: true });
    expect(validateDigitalAssetFile("application/zip", 1024 * 1024 * 10)).toEqual({ valid: true });
    expect(validateDigitalAssetFile("application/x-msdownload", 500)).toEqual(
      expect.objectContaining({ valid: false })
    );
    expect(validateDigitalAssetFile("application/pdf", 26 * 1024 * 1024)).toEqual(
      expect.objectContaining({ valid: false })
    );
  });

  it("signs and verifies time-limited download tokens scoped strictly to productId", () => {
    const token = createSignedDownloadToken({
      productId: "prod_1",
      buyerEmail: "Buyer@Example.com",
      ttlSeconds: 3600,
    });

    const valid = verifySignedDownloadToken(token, "prod_1");
    expect(valid).toMatchObject({
      valid: true,
      productId: "prod_1",
      buyerEmail: "buyer@example.com",
    });

    const wrongProduct = verifySignedDownloadToken(token, "prod_other");
    expect(wrongProduct.valid).toBe(false);

    const expired = createSignedDownloadToken({
      productId: "prod_1",
      buyerEmail: "buyer@example.com",
      ttlSeconds: -10,
    });
    expect(verifySignedDownloadToken(expired, "prod_1").valid).toBe(false);

    const url = createSignedDownloadUrl("prod_1", "buyer@example.com");
    expect(url).toContain("/api/products/download/prod_1?token=");
  });
});
