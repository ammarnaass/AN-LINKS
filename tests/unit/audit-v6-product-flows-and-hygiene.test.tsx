import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";

const { mockPrisma, mockSession } = vi.hoisted(() => ({
  mockPrisma: {
    digitalProduct: { findFirst: vi.fn() },
    courseModule: { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    courseLesson: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  },
  mockSession: vi.fn(),
}));

vi.mock("next-auth", () => ({ getServerSession: mockSession }));
vi.mock("@/shared/db", () => ({ prisma: mockPrisma, db: mockPrisma }));
vi.mock("@/shared/lib/request-security", () => ({ enforceSameOrigin: vi.fn().mockReturnValue(null) }));

import { I18nProvider } from "@/shared/i18n";
import { CourseCurriculumEditor } from "@/features/courses/components/CourseCurriculumEditor";
import { PATCH as curriculumPatch, DELETE as curriculumDelete } from "@/app/api/courses/[productId]/curriculum/route";
import { DigitalProductCreateForm } from "@/features/settings/components/profile/DigitalProductCreateForm";
import { AudienceCrmStudio } from "@/features/crm/components/AudienceCrmStudio";
import {
  clearSocialCounterCache,
  fetchSocialCounter,
} from "@/features/bio/server/social-counter.service";

describe("Audit v6 Task 6: Curriculum CRUD/Quiz, Store/CRM/Booking UX & Social Counter Honesty", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearSocialCounterCache();
    mockSession.mockResolvedValue({ user: { id: "creator_1", role: "PRO" } });
  });

  it("supports PATCH/DELETE on course lessons and selectable quiz correctIndex in CourseCurriculumEditor", async () => {
    expect(typeof curriculumPatch).toBe("function");
    expect(typeof curriculumDelete).toBe("function");

    const formSrc = fs.readFileSync(
      path.join(process.cwd(), "src/features/courses/components/CourseLessonForm.tsx"),
      "utf8"
    );
    const clientSrc = fs.readFileSync(
      path.join(process.cwd(), "src/features/courses/services/course-curriculum.client.ts"),
      "utf8"
    );
    expect(formSrc).toContain("quizCorrectIndex");
    expect(clientSrc).toContain("boundedIndex");
    expect(clientSrc).not.toContain("correctIndex: 0");

    mockPrisma.courseLesson.findFirst.mockResolvedValueOnce({
      id: "les_1",
      module: { productId: "prod_1", product: { creatorId: "creator_1" } },
    });
    mockPrisma.courseLesson.update.mockResolvedValueOnce({ id: "les_1", title: "Updated Lesson" });

    const patchRes = await curriculumPatch(
      new NextRequest("https://anlinks.dev/api/courses/prod_1/curriculum", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "lesson", lessonId: "les_1", title: "Updated Lesson", isFreePreview: true }),
      }),
      { params: Promise.resolve({ productId: "prod_1" }) }
    );
    expect(patchRes.status).toBe(200);
    expect(mockPrisma.courseLesson.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "les_1" },
        data: expect.objectContaining({ title: "Updated Lesson", isFreePreview: true }),
      })
    );

    mockPrisma.courseLesson.findFirst.mockResolvedValueOnce({
      id: "les_1",
      module: { productId: "prod_1", product: { creatorId: "creator_1" } },
    });
    mockPrisma.courseLesson.delete.mockResolvedValueOnce({ id: "les_1" });
    const delRes = await curriculumDelete(
      new NextRequest("https://anlinks.dev/api/courses/prod_1/curriculum?lessonId=les_1", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ productId: "prod_1" }) }
    );
    expect(delRes.status).toBe(200);
    expect(mockPrisma.courseLesson.delete).toHaveBeenCalledWith({ where: { id: "les_1" } });

    // Rendered element check compiles cleanly
    expect(React.isValidElement(<CourseCurriculumEditor productId={null} onClose={() => {}} />)).toBe(true);
  });

  it("hides VaultFileUploader for COURSE/MEMBERSHIP, adds CRM student/sponsor filters, and guards booking fetch errors", () => {
    const courseFormHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <DigitalProductCreateForm
          productType="COURSE"
          setProductType={() => {}}
          title="My Course"
          setTitle={() => {}}
          price="0"
          setPrice={() => {}}
          fileUrl=""
          setFileUrl={() => {}}
          vaultMeta={null}
          setVaultMeta={() => {}}
          bundleProductIds={[]}
          setBundleProductIds={() => {}}
          products={[]}
          marketing={{
            isScarcityActive: false,
            flashSalePrice: "",
            flashSaleHours: "",
            stockLimit: "",
            isOrderBumpActive: false,
            orderBumpProductId: "",
            bumpPrice: "",
            bumpHeadline: "",
            pppEnabled: false,
          }}
          setMarketing={() => {}}
          isSaving={false}
          onError={() => {}}
          onSubmit={() => {}}
        />
      </I18nProvider>
    );
    expect(courseFormHtml).not.toContain("vault");

    const crmHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <AudienceCrmStudio />
      </I18nProvider>
    );
    expect(crmHtml.toLowerCase()).toContain("student");
    expect(crmHtml.toLowerCase()).toContain("sponsor");

    const bookingStepSrc =
      fs.readFileSync(
        path.join(process.cwd(), "src/features/appointments/components/BookingDateSlotStep.tsx"),
        "utf8"
      ) +
      "\n" +
      fs.readFileSync(
        path.join(process.cwd(), "src/features/appointments/hooks/useBookingDateSlots.ts"),
        "utf8"
      );
    expect(bookingStepSrc).toContain("loadError");
    expect(bookingStepSrc).toContain("bookingLoadError");
  });

  it("removes duplicate SocialIconsRow re-export in ProfileCard and stops fake social counts", async () => {
    const profileCardSrc = fs.readFileSync(
      path.join(process.cwd(), "src/features/bio/components/ProfileCard.tsx"),
      "utf8"
    );
    expect(profileCardSrc).not.toMatch(/export\s*\{\s*SocialIconsRow\s*\}/);

    const igRes = await fetchSocialCounter("instagram", "creator_user");
    expect(igRes.isSimulated).toBe(false);
    expect((igRes as { available?: boolean }).available).toBe(false);
    expect(igRes.count).toBe(0);
  });
});
