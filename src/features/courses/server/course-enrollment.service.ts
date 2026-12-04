import crypto from "node:crypto";
import { prisma } from "@/shared/db";
import { CoursePortalDataDTO, LessonQuizItem } from "../types/courses.types";

export function hashEnrollmentToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken.trim()).digest("hex");
}

export async function provisionCourseEnrollment(params: {
  productId: string;
  buyerEmail: string;
  orderId?: string;
  productType?: string;
}) {
  const email = params.buyerEmail.trim().toLowerCase();
  const rawToken = crypto.randomBytes(24).toString("hex");
  const accessTokenHash = hashEnrollmentToken(rawToken);
  const existing = await prisma.courseEnrollment.findUnique?.({
    where: { productId_buyerEmail: { productId: params.productId, buyerEmail: email } },
    select: { expiresAt: true, accessTokenHash: true },
  });
  let expiresAt: Date | null = null;
  if (params.productType === "MEMBERSHIP") {
    const baseMs =
      existing?.expiresAt && existing.expiresAt.getTime() > Date.now()
        ? existing.expiresAt.getTime()
        : Date.now();
    expiresAt = new Date(baseMs + 30 * 24 * 60 * 60 * 1000);
  }

  const preserveExistingToken = Boolean(existing?.accessTokenHash);
  const enrollment = await prisma.courseEnrollment.upsert({
    where: {
      productId_buyerEmail: {
        productId: params.productId,
        buyerEmail: email,
      },
    },
    create: {
      productId: params.productId,
      buyerEmail: email,
      orderId: params.orderId || null,
      accessTokenHash,
      status: "ACTIVE",
      expiresAt,
    },
    update: {
      orderId: params.orderId || undefined,
      ...(!preserveExistingToken ? { accessTokenHash } : {}),
      status: "ACTIVE",
      expiresAt,
      renewalReminderSentAt: null,
    },
  });

  return {
    enrollment,
    rawToken,
    portalUrl: `/learn/${encodeURIComponent(params.productId)}?token=${encodeURIComponent(rawToken)}`,
  };
}

export async function verifyAndLoadCoursePortal(
  productId: string,
  rawToken?: string | null
): Promise<CoursePortalDataDTO | null> {
  const product = await prisma.digitalProduct.findUnique({
    where: { id: productId },
    include: {
      courseModules: {
        orderBy: { position: "asc" },
        include: { lessons: { orderBy: { position: "asc" } } },
      },
    },
  });

  if (!product) return null;

  let enrollment: {
    status: string;
    expiresAt: Date | null;
    completedLessonIds: string[];
  } | null = null;

  if (rawToken?.trim()) {
    const hash = hashEnrollmentToken(rawToken);
    const found = await prisma.courseEnrollment.findUnique({
      where: { accessTokenHash: hash },
    });
    if (
      found &&
      found.productId === productId &&
      found.status === "ACTIVE" &&
      (!found.expiresAt || found.expiresAt.getTime() > Date.now())
    ) {
      enrollment = found;
    }
  }

  const hasAccess = Boolean(enrollment);
  if ((product as { isActive?: boolean }).isActive === false && !hasAccess) {
    return null;
  }

  const sanitizedModules = product.courseModules.map((mod) => ({
    id: mod.id,
    productId: mod.productId,
    title: mod.title,
    position: mod.position,
    lessons: mod.lessons.map((les) => {
      const unlocked = hasAccess || les.isFreePreview;
      return {
        id: les.id,
        moduleId: les.moduleId,
        title: les.title,
        description: les.description,
        durationMinutes: les.durationMinutes,
        position: les.position,
        isFreePreview: les.isFreePreview,
        videoUrl: unlocked ? les.videoUrl : null,
        contentMarkdown: unlocked ? les.contentMarkdown : null,
        attachmentUrl: unlocked ? les.attachmentUrl : null,
        quizJson: unlocked ? (les.quizJson as unknown as LessonQuizItem | null) : null,
      };
    }),
  }));

  return {
    productId: product.id,
    title: product.title,
    description: product.description,
    productType: product.productType,
    price: product.price,
    currency: product.currency,
    hasAccess,
    expiresAt: enrollment?.expiresAt ? enrollment.expiresAt.toISOString() : null,
    completedLessonIds: enrollment?.completedLessonIds || [],
    modules: sanitizedModules,
  };
}

export async function toggleLessonCompletion(
  productId: string,
  rawToken: string,
  lessonId: string,
  completed: boolean
) {
  if (!rawToken?.trim()) throw new Error("رمز الوصول مطلوب");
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
    throw new Error("الاشتراك غير صالح أو منتهي الصلاحية");
  }

  const lessonClient = prisma.courseLesson as unknown as {
    findFirst?: (args: unknown) => Promise<{ id: string } | null>;
  };
  if (typeof lessonClient?.findFirst === "function") {
    const lesson = await lessonClient.findFirst({
      where: { id: lessonId, module: { productId } },
      select: { id: true },
    });
    if (!lesson) {
      throw new Error("الدرس غير موجود ضمن هذه الدورة");
    }
  }

  const current = new Set(enrollment.completedLessonIds || []);
  if (completed) current.add(lessonId);
  else current.delete(lessonId);

  return prisma.courseEnrollment.update({
    where: { id: enrollment.id },
    data: { completedLessonIds: Array.from(current) },
  });
}
