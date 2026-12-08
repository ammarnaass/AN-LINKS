import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/shared/db", () => ({
  prisma: {
    user: { findUnique: vi.fn(), findFirst: vi.fn() },
    digitalOrder: { findMany: vi.fn() },
  },
}));

vi.mock("@/features/auth/server/edge-middleware.helper", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/features/auth/server/edge-middleware.helper")
  >();
  return {
    ...actual,
    getEdgeMaintenanceState: vi.fn().mockResolvedValue({ active: false }),
  };
});

vi.mock("next-auth/jwt", () => ({
  getToken: vi.fn().mockResolvedValue(null),
}));

import { prisma } from "@/shared/db";
import {
  enforceRateLimit,
  enforceRateLimitAsync,
  resetRateLimitStore,
} from "@/shared/lib/rate-limiter";
import { createMaintenanceResponse } from "@/features/auth/server/edge-middleware.helper";
import { middleware } from "@/middleware";
import * as checkoutRoute from "@/app/api/bio/[username]/checkout/route";
import * as bookRoute from "@/app/api/bio/[username]/appointments/book/route";
import * as libraryOrdersRoute from "@/app/api/library/orders/route";

describe("Audit v7 Task 2 — Rate Limiter, Edge Auth/Maintenance & Public API Localization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitStore();
  });

  it("localizes HTTP 429 error in enforceRateLimit & enforceRateLimitAsync across ar/en/fr", async () => {
    const enReq = new NextRequest("http://localhost:3000/api/bio/test/checkout", {
      headers: { cookie: "NEXT_LOCALE=en", "x-forwarded-for": "1.2.3.4" },
    });
    expect(enforceRateLimit(enReq, "t2_sync_en", { maxAttempts: 1, windowMs: 60000 })).toBeNull();
    const enBlocked = enforceRateLimit(enReq, "t2_sync_en", { maxAttempts: 1, windowMs: 60000 });
    expect(enBlocked?.status).toBe(429);
    const enJson = await enBlocked?.json();
    expect(enJson.error).not.toMatch(/[\u0600-\u06FF]/);
    expect(enJson.error.toLowerCase()).toContain("too many");

    const frReq = new NextRequest("http://localhost:3000/api/bio/test/checkout", {
      headers: { cookie: "anlinks_locale=fr", "x-forwarded-for": "1.2.3.5" },
    });
    expect(await enforceRateLimitAsync(frReq, "t2_async_fr", { maxAttempts: 1, windowMs: 60000 })).toBeNull();
    const frBlocked = await enforceRateLimitAsync(frReq, "t2_async_fr", { maxAttempts: 1, windowMs: 60000 });
    expect(frBlocked?.status).toBe(429);
    const frJson = await frBlocked?.json();
    expect(frJson.error).not.toMatch(/[\u0600-\u06FF]/);
    expect(frJson.error.toLowerCase()).toContain("trop de");
  });

  it("localizes Edge maintenance HTML/JSON and middleware 401 responses", async () => {
    const enHtml = await createMaintenanceResponse("/dashboard", undefined, "en").text();
    expect(enHtml).toContain('lang="en" dir="ltr"');
    expect(enHtml).toContain("Scheduled Maintenance");

    const frApi = await createMaintenanceResponse("/api/links", undefined, "fr").json();
    expect(frApi.error).not.toMatch(/[\u0600-\u06FF]/);

    const mwEn = await middleware(
      new NextRequest("http://localhost:3000/api/links", {
        headers: { host: "localhost:3000", cookie: "NEXT_LOCALE=en" },
      })
    );
    expect(mwEn.status).toBe(401);
    const mwEnJson = await mwEn.json();
    expect(mwEnJson.error).toBe("Unauthorized");

    const mwFr = await middleware(
      new NextRequest("http://localhost:3000/api/links", {
        headers: { host: "localhost:3000", cookie: "NEXT_LOCALE=fr" },
      })
    );
    expect(mwFr.status).toBe(401);
    const mwFrJson = await mwFr.json();
    expect(mwFrJson.error).toBe("Non autorisé");
  });

  it("localizes public checkout, booking, and library errors without Arabic leakage", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

    const badCheckoutEn = await checkoutRoute.POST(
      new NextRequest("http://localhost:3000/api/bio/demo/checkout", {
        method: "POST",
        headers: { cookie: "NEXT_LOCALE=en", "content-type": "application/json" },
        body: JSON.stringify({ productId: "p1", buyerEmail: "invalid-email" }),
      }),
      { params: Promise.resolve({ username: "demo" }) }
    );
    expect(badCheckoutEn.status).toBe(400);
    const checkoutJson = await badCheckoutEn.json();
    expect(checkoutJson.error).not.toMatch(/[\u0600-\u06FF]/);

    const bookFr = await bookRoute.POST(
      new NextRequest("http://localhost:3000/api/bio/missing/appointments/book", {
        method: "POST",
        headers: { cookie: "NEXT_LOCALE=fr", "content-type": "application/json" },
        body: JSON.stringify({ clientName: "Alex", startAt: new Date().toISOString(), serviceId: "s1" }),
      }),
      { params: Promise.resolve({ username: "missing" }) }
    );
    expect(bookFr.status).toBe(404);
    const bookJson = await bookFr.json();
    expect(bookJson.error).not.toMatch(/[\u0600-\u06FF]/);

    const libEn = await libraryOrdersRoute.GET(
      new NextRequest("http://localhost:3000/api/library/orders?token=bad_tok", {
        headers: { cookie: "NEXT_LOCALE=en" },
      })
    );
    expect(libEn.status).toBe(401);
    const libJson = await libEn.json();
    expect(libJson.error).not.toMatch(/[\u0600-\u06FF]/);
  });
});
