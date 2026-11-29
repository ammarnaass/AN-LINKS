import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "@/shared/db";
import { issueCourseCertificate } from "@/features/courses/server/course-certificate.service";
import { aggregateUtmClickBreakdown } from "@/features/analytics/services/analytics-breakdown.service";

vi.mock("@/shared/db", () => ({
  prisma: {
    courseEnrollment: {
      findUnique: vi.fn(),
    },
    digitalProduct: {
      findUnique: vi.fn(),
    },
    courseCertificate: {
      upsert: vi.fn(),
    },
  },
}));

describe("Phase 12 Task 4: Verified LMS Certificates & LinkClick UTM Breakdown", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects issuing certificate before 100% lesson completion", async () => {
    vi.mocked(prisma.courseEnrollment.findUnique).mockResolvedValueOnce({
      id: "enr_1",
      productId: "prod_1",
      buyerEmail: "student@example.com",
      status: "ACTIVE",
      expiresAt: null,
      completedLessonIds: ["les_1"],
    } as any);

    vi.mocked(prisma.digitalProduct.findUnique).mockResolvedValueOnce({
      id: "prod_1",
      title: "دورة البرمجة",
      courseModules: [{ lessons: [{ id: "les_1" }, { id: "les_2" }] }],
    } as any);

    await expect(issueCourseCertificate("prod_1", "raw_token_123")).rejects.toThrow(/100%/i);
  });

  it("issues verifiable certificate record once all course lessons are completed", async () => {
    vi.mocked(prisma.courseEnrollment.findUnique).mockResolvedValueOnce({
      id: "enr_1",
      productId: "prod_1",
      buyerEmail: "student@example.com",
      status: "ACTIVE",
      expiresAt: null,
      completedLessonIds: ["les_1", "les_2"],
    } as any);

    vi.mocked(prisma.digitalProduct.findUnique).mockResolvedValueOnce({
      id: "prod_1",
      title: "دورة البرمجة",
      courseModules: [{ lessons: [{ id: "les_1" }, { id: "les_2" }] }],
    } as any);

    vi.mocked(prisma.courseCertificate.upsert).mockResolvedValueOnce({
      id: "cert_1",
      certificateCode: "ANL-CERT-ABC123",
      courseTitle: "دورة البرمجة",
    } as any);

    const cert = await issueCourseCertificate("prod_1", "raw_token_123", "خالد محمد");
    expect(cert.certificateCode).toMatch(/^ANL-CERT-/);
  });

  it("aggregates LinkClick utmSource counts accurately", () => {
    expect(aggregateUtmClickBreakdown([])).toEqual([]);
    expect(
      aggregateUtmClickBreakdown([
        { utmSource: "instagram" },
        { utmSource: "instagram" },
        { utmSource: "tiktok" },
        { utmSource: null },
      ])
    ).toEqual([
      { source: "instagram", clicks: 2, percentage: 67 },
      { source: "tiktok", clicks: 1, percentage: 33 },
    ]);
  });
});
