import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { prisma } from "@/shared/db";
import {
  createCourseModule,
  createCourseLesson,
} from "@/features/courses/server/course-curriculum.service";
import {
  provisionCourseEnrollment,
  verifyAndLoadCoursePortal,
  toggleLessonCompletion,
} from "@/features/courses/server/course-enrollment.service";

vi.mock("@/shared/db", () => ({
  prisma: {
    digitalProduct: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
    },
    courseModule: {
      create: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
    },
    courseLesson: {
      create: vi.fn(),
    },
    courseEnrollment: {
      upsert: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

describe("Task 2: Mini-Courses LMS & Creator Memberships", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates modules and lessons for a creator owned course product", async () => {
    vi.mocked(prisma.digitalProduct.findFirst).mockResolvedValueOnce({
      id: "course_1",
      creatorId: "creator_1",
      productType: "COURSE",
    } as any);
    vi.mocked(prisma.courseModule.create).mockResolvedValueOnce({
      id: "mod_1",
      productId: "course_1",
      title: "الوحدة الأولى: الأساسيات",
      position: 0,
    } as any);

    const mod = await createCourseModule("creator_1", "course_1", "الوحدة الأولى: الأساسيات");
    expect(mod.id).toBe("mod_1");

    vi.mocked(prisma.courseModule.findFirst).mockResolvedValueOnce({
      id: "mod_1",
      product: { creatorId: "creator_1" },
    } as any);
    vi.mocked(prisma.courseLesson.create).mockResolvedValueOnce({
      id: "les_1",
      moduleId: "mod_1",
      title: "الدرس الافتتاحي",
      videoUrl: "https://vimeo.com/12345",
      durationMinutes: 12,
      isFreePreview: true,
    } as any);

    const lesson = await createCourseLesson("creator_1", "mod_1", {
      title: "الدرس الافتتاحي",
      videoUrl: "https://vimeo.com/12345",
      durationMinutes: 12,
      isFreePreview: true,
    });
    expect(lesson.id).toBe("les_1");
    expect(lesson.isFreePreview).toBe(true);
  });

  it("provisions enrollment with 30-day expiry for MEMBERSHIP products and lifetime for COURSE", async () => {
    (vi.mocked(prisma.courseEnrollment.upsert) as any).mockImplementation(async (args: any) => ({
      id: "enr_1",
      productId: args.create.productId,
      buyerEmail: args.create.buyerEmail,
      accessTokenHash: args.create.accessTokenHash,
      expiresAt: args.create.expiresAt,
      status: "ACTIVE",
    }) as any);

    const resCourse = await provisionCourseEnrollment({
      productId: "course_1",
      buyerEmail: "Student@Example.com",
      orderId: "ord_1",
      productType: "COURSE",
    });
    expect(resCourse.rawToken).toHaveLength(48);
    expect(resCourse.portalUrl).toContain("/learn/course_1?token=");
    expect(resCourse.enrollment.expiresAt).toBeNull();

    const resMem = await provisionCourseEnrollment({
      productId: "mem_1",
      buyerEmail: "member@example.com",
      orderId: "ord_2",
      productType: "MEMBERSHIP",
    });
    expect(resMem.enrollment.expiresAt).toBeInstanceOf(Date);
    expect((resMem.enrollment.expiresAt as Date).getTime()).toBeGreaterThan(Date.now() + 25 * 86400_000);
  });

  it("hides locked lesson videoUrl when guest has no valid token, and unlocks with active token", async () => {
    vi.mocked(prisma.digitalProduct.findUnique).mockResolvedValue({
      id: "course_1",
      title: "دورة بناء الأنظمة",
      description: "وصف الدورة",
      productType: "COURSE",
      price: 299,
      currency: "SAR",
      courseModules: [
        {
          id: "mod_1",
          title: "الوحدة 1",
          position: 0,
          lessons: [
            { id: "les_free", title: "مقدمة مجانية", videoUrl: "https://cdn.anlinks.dev/free.mp4", contentMarkdown: "أهلاً", durationMinutes: 5, position: 0, isFreePreview: true },
            { id: "les_paid", title: "الدرس المدفوع", videoUrl: "https://cdn.anlinks.dev/paid.mp4", contentMarkdown: "سري", durationMinutes: 25, position: 1, isFreePreview: false },
          ],
        },
      ],
    } as any);

    const guestView = await verifyAndLoadCoursePortal("course_1", null);
    expect(guestView?.hasAccess).toBe(false);
    expect(guestView?.modules[0].lessons[0].videoUrl).toBe("https://cdn.anlinks.dev/free.mp4");
    expect(guestView?.modules[0].lessons[1].videoUrl).toBeNull();

    vi.mocked(prisma.courseEnrollment.findUnique).mockResolvedValueOnce({
      id: "enr_1",
      productId: "course_1",
      buyerEmail: "s@example.com",
      status: "ACTIVE",
      expiresAt: null,
      completedLessonIds: ["les_free"],
    } as any);

    const enrolledView = await verifyAndLoadCoursePortal("course_1", "valid_token_abc");
    expect(enrolledView?.hasAccess).toBe(true);
    expect(enrolledView?.modules[0].lessons[1].videoUrl).toBe("https://cdn.anlinks.dev/paid.mp4");
    expect(enrolledView?.completedLessonIds).toEqual(["les_free"]);
  });

  it("toggles lesson completion idempotently for active enrollments", async () => {
    vi.mocked(prisma.courseEnrollment.findUnique).mockResolvedValueOnce({
      id: "enr_1",
      productId: "course_1",
      status: "ACTIVE",
      expiresAt: null,
      completedLessonIds: ["les_1"],
    } as any);
    vi.mocked(prisma.courseEnrollment.update).mockResolvedValueOnce({
      completedLessonIds: ["les_1", "les_2"],
    } as any);

    const updated = await toggleLessonCompletion("course_1", "raw_tok", "les_2", true);
    expect(updated.completedLessonIds).toEqual(["les_1", "les_2"]);
  });

  it("renders text/article lesson content and completion controls when hasAccess is true even without videoUrl", async () => {
    const mod = (await import("@/features/courses/components/CoursePlayerPortal")) as any;
    const textLesson = {
      id: "les_text", moduleId: "mod_1", title: "مقالة إرشادية", videoUrl: null,
      contentMarkdown: "هذا محتوى نصي تفصيلي متاح للمشتركين",
      attachmentUrl: "https://cdn.anlinks.dev/guide.pdf", durationMinutes: 10, position: 0, isFreePreview: false,
    };
    const html = renderToStaticMarkup(
      React.createElement(mod.CoursePortalView, {
        productId: "course_1", token: "valid_tok", loading: false, error: null,
        onRetry: () => {}, onSelectLesson: () => {}, onToggleComplete: () => {},
        showCert: false, onOpenCert: () => {}, onCloseCert: () => {}, activeLesson: textLesson,
        portal: {
          productId: "course_1", title: "دورة الإنتاجية", productType: "COURSE", price: 100, currency: "SAR",
          hasAccess: true, completedLessonIds: [],
          modules: [{ id: "mod_1", productId: "course_1", title: "الوحدة 1", position: 0, lessons: [textLesson] }],
        },
      })
    );
    expect(html).toContain("هذا محتوى نصي تفصيلي متاح للمشتركين");
    expect(html).toContain("تحديد كمكتمل");
    expect(html).toContain("https://cdn.anlinks.dev/guide.pdf");
    expect(html).not.toContain("هذا الدرس مخصص للمشتركين فقط");
  });

  it("displays retry error state when course portal fetch fails", async () => {
    const mod = (await import("@/features/courses/components/CoursePlayerPortal")) as any;
    const result = await mod.fetchCoursePortal("course_1", "tok", vi.fn().mockRejectedValueOnce(new Error("Network")));
    expect(result.portal).toBeNull();
    expect(result.error).toBeTruthy();

    const errorHtml = renderToStaticMarkup(
      React.createElement(mod.CoursePortalView, {
        productId: "course_1", loading: false, error: result.error, portal: null, activeLesson: null,
        onRetry: () => {}, onSelectLesson: () => {}, onToggleComplete: () => {},
        showCert: false, onOpenCert: () => {}, onCloseCert: () => {},
      })
    );
    expect(errorHtml).toContain("إعادة المحاولة");
    expect(errorHtml).toContain(result.error);
  });
});
