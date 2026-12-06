import crypto from "node:crypto";
import { prisma } from "@/shared/db";
import { hashEnrollmentToken } from "./course-enrollment.service";
import { enqueueWebhookEvent } from "@/features/webhooks/server";

/** Issues or returns a persisted verifiable certificate when 100% of course lessons are complete. */
export async function issueCourseCertificate(
  productId: string,
  rawToken: string,
  studentName?: string
) {
  if (!rawToken?.trim()) {
    throw new Error("رمز الاشتراك مطلوب لإصدار الشهادة");
  }

  const hash = hashEnrollmentToken(rawToken);
  const enrollment = await prisma.courseEnrollment.findUnique({
    where: { accessTokenHash: hash },
  });

  if (
    !enrollment ||
    enrollment.productId !== productId ||
    enrollment.status !== "ACTIVE" ||
    (enrollment.expiresAt && enrollment.expiresAt.getTime() <= Date.now())
  ) {
    throw new Error("لا تملك صلاحية وصول سارية لهذه الدورة");
  }

  const product = await prisma.digitalProduct.findUnique({
    where: { id: productId },
    select: {
      id: true,
      creatorId: true,
      title: true,
      courseModules: { select: { lessons: { select: { id: true } } } },
    },
  });

  if (!product) {
    throw new Error("الدورة غير موجودة");
  }

  const allLessonIds = product.courseModules.flatMap((m) => m.lessons.map((l) => l.id));
  if (allLessonIds.length === 0) {
    throw new Error("لا توجد دروس في هذه الدورة بعد");
  }

  const completedSet = new Set(enrollment.completedLessonIds || []);
  const allCompleted = allLessonIds.every((id) => completedSet.has(id));
  if (!allCompleted) {
    throw new Error("يجب إتمام 100% من دروس الدورة لإصدار الشهادة الموثقة");
  }

  const certClient = prisma.courseCertificate as unknown as {
    findUnique?: (args: unknown) => Promise<Awaited<ReturnType<typeof prisma.courseCertificate.upsert>> | null>;
    upsert: typeof prisma.courseCertificate.upsert;
  };
  if (typeof certClient.findUnique === "function") {
    const existing = await certClient.findUnique({
      where: {
        productId_studentEmail: {
          productId,
          studentEmail: enrollment.buyerEmail,
        },
      },
    });
    if (existing) {
      return existing;
    }
  }

  const cleanStudentName = studentName?.trim().slice(0, 100) || null;
  const certificateCode = `ANL-CERT-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

  const certificate = await prisma.courseCertificate.upsert({
    where: {
      productId_studentEmail: {
        productId,
        studentEmail: enrollment.buyerEmail,
      },
    },
    create: {
      certificateCode,
      productId,
      enrollmentId: enrollment.id,
      studentEmail: enrollment.buyerEmail,
      studentName: cleanStudentName,
      courseTitle: product.title,
    },
    update: {
      courseTitle: product.title,
    },
  });

  if (product.creatorId) {
    void enqueueWebhookEvent({
      creatorId: product.creatorId,
      event: "course.completed",
      payload: {
        certificateId: certificate.id,
        certificateCode: certificate.certificateCode,
        productId,
        courseTitle: product.title,
        studentEmail: enrollment.buyerEmail,
        studentName: certificate.studentName,
      },
    }).catch(() => {});
  }

  return certificate;
}

export async function verifyPublicCertificate(code: string) {
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) return null;
  return prisma.courseCertificate.findUnique({
    where: { certificateCode: cleanCode },
    include: {
      product: { select: { title: true, creatorId: true } },
    },
  });
}
