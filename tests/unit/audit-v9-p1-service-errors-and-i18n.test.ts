import fs from "node:fs";
import path from "node:path";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}));

vi.mock("@/features/auth/server/session-guard", () => ({
  getServerAuthStatus: vi.fn(),
}));

vi.mock("@/shared/db", () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    nfcCardOrder: { findUnique: vi.fn(), findFirst: vi.fn(), count: vi.fn(), findMany: vi.fn() },
    courseEnrollment: { findUnique: vi.fn() },
    digitalProduct: { findUnique: vi.fn() },
  },
}));

import { prisma } from "@/shared/db";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import * as checkUsernameRoute from "@/app/api/auth/check-username/route";
import * as adminNfcOrderByIdRoute from "@/app/api/admin/nfc-orders/[id]/route";
import * as certificateRoute from "@/app/api/learn/[productId]/certificate/route";
import { parseOptionalDate, parseSafeStyleField, validateLinkScheduleRange } from "@/features/links/server/link-validation.helper";
import { validateProfileEnums, validateAndExtractCustomBackground } from "@/features/appearance/server/profile-validation.helper";
import { creatorCouponError } from "@/features/products/server/creator-coupon-errors";
import { affiliateError } from "@/features/affiliate/server/affiliate-error-messages";
import { CustomDomainQuotaError } from "@/features/domains/services/dns-verification.service";

describe("Audit v9 P1-1 — Structured ServiceErrors & Localized Residuals", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("localizes /api/auth/check-username reserved, invalid, and taken reasons in en/fr", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ id: "u1" } as never);
    const enTaken = await checkUsernameRoute.GET(
      new NextRequest("http://localhost:3000/api/auth/check-username?username=takenuser", {
        headers: { cookie: "NEXT_LOCALE=en" },
      })
    );
    const enJson = await enTaken.json();
    expect(enJson.available).toBe(false);
    expect(enJson.reason).not.toMatch(/[\u0600-\u06FF]/);

    const frBad = await checkUsernameRoute.GET(
      new NextRequest("http://localhost:3000/api/auth/check-username?username=a", {
        headers: { cookie: "NEXT_LOCALE=fr" },
      })
    );
    const frJson = await frBad.json();
    expect(frJson.available).toBe(false);
    expect(frJson.reason).not.toMatch(/[\u0600-\u06FF]/);
  });

  it("maps NFC order missing error via structured ServiceError status (404) & localized message", async () => {
    vi.mocked(getServerAuthStatus).mockResolvedValueOnce({
      isAuthenticated: true,
      isRegistered: true,
      isAdmin: true,
      sessionToken: "t1",
      user: { id: "adm1", username: "admin", role: "ADMIN" },
    });
    vi.mocked(prisma.nfcCardOrder.findUnique).mockResolvedValueOnce(null);

    const res = await adminNfcOrderByIdRoute.PATCH(
      new NextRequest("http://localhost:3000/api/admin/nfc-orders/missing-id", {
        method: "PATCH",
        headers: {
          cookie: "NEXT_LOCALE=en",
          "content-type": "application/json",
          origin: "http://localhost:3000",
          host: "localhost:3000",
        },
        body: JSON.stringify({ status: "PROCESSING" }),
      }),
      { params: Promise.resolve({ id: "missing-id" }) }
    );
    expect(res.status).toBe(404);
    const json = await res.json();
    expect(json.error).not.toMatch(/[\u0600-\u06FF]/);
  });

  it("maps certificate missing/unpermitted errors via structured ServiceError & locale", async () => {
    const res403 = await certificateRoute.POST(
      new NextRequest("http://localhost:3000/api/learn/p1/certificate", {
        method: "POST",
        headers: { cookie: "NEXT_LOCALE=en", "content-type": "application/json" },
        body: JSON.stringify({ token: "" }),
      }),
      { params: Promise.resolve({ productId: "p1" }) }
    );
    expect(res403.status).toBe(403);
    expect((await res403.json()).error).not.toMatch(/[\u0600-\u06FF]/);
  });

  it("leaves zero Arabic .includes() HTTP error classification in src/app/api/**", () => {
    const targets = [
      "src/app/api/admin/nfc-orders/route.ts",
      "src/app/api/admin/nfc-orders/[id]/route.ts",
      "src/app/api/nfc-card/orders/route.ts",
      "src/app/api/learn/[productId]/certificate/route.ts",
    ];
    for (const rel of targets) {
      const content = fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");
      expect(content).not.toMatch(/\.includes\([^)]*[\u0600-\u06FF]/);
    }
  });

  it("localizes domain helpers and preserves ServiceError Arabic default + trilingual translations", () => {
    expect(parseSafeStyleField("<script>", "customBgColor", "en").error).not.toMatch(/[\u0600-\u06FF]/);
    expect(parseOptionalDate("not-a-date", "scheduledStart", "fr").error).not.toMatch(/[\u0600-\u06FF]/);
    expect(
      validateLinkScheduleRange(new Date("2026-05-10"), new Date("2026-05-01"), "en")
    ).not.toMatch(/[\u0600-\u06FF]/);
    expect(validateProfileEnums({ buttonStyle: "invalid" }, "fr")).not.toMatch(/[\u0600-\u06FF]/);
    expect(validateAndExtractCustomBackground(123, "en").error).not.toMatch(/[\u0600-\u06FF]/);

    const couponErr = creatorCouponError("CODE_EXISTS");
    expect(couponErr.message).toMatch(/[\u0600-\u06FF]/);
    expect(couponErr.localize("en")).toContain("already exists");
    expect(couponErr.localize("fr")).toContain("existe déjà");

    const affErr = affiliateError("CREATOR_NOT_FOUND");
    expect(affErr.httpStatus).toBe(404);
    expect(affErr.localize("en")).toBe("Requested creator not found");

    const domainErr = new CustomDomainQuotaError();
    expect(domainErr.httpStatus).toBe(403);
    expect(domainErr.localize("en")).toContain("Pro and Agency");
  });
});
