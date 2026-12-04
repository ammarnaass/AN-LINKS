import { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { sanitizeUrl } from "@/shared/utils/url-sanitizer";
import { CourseModuleDTO, CreateLessonInput } from "../types/courses.types";

export async function getCourseCurriculumForCreator(
  creatorId: string,
  productId: string
): Promise<CourseModuleDTO[]> {
  const product = await prisma.digitalProduct.findFirst({
    where: { id: productId, creatorId },
    select: { id: true },
  });
  if (!product) throw new Error("المنتج أو الدورة غير موجودة");

  const modules = await prisma.courseModule.findMany({
    where: { productId },
    orderBy: { position: "asc" },
    include: { lessons: { orderBy: { position: "asc" } } },
  });

  return modules as CourseModuleDTO[];
}

export async function createCourseModule(
  creatorId: string,
  productId: string,
  title: string
) {
  const cleanTitle = title.trim();
  if (!cleanTitle) throw new Error("عنوان الوحدة التعليمية مطلوب");

  const product = await prisma.digitalProduct.findFirst({
    where: { id: productId, creatorId },
    select: { id: true },
  });
  if (!product) throw new Error("الدورة غير موجودة أو غير مصرح بها");

  return prisma.courseModule.create({
    data: {
      productId,
      title: cleanTitle,
      position: 0,
    },
  });
}

export async function createCourseLesson(
  creatorId: string,
  moduleId: string,
  input: CreateLessonInput & { expectedProductId?: string }
) {
  const cleanTitle = input.title?.trim();
  if (!cleanTitle) throw new Error("عنوان الدرس مطلوب");

  const mod = await prisma.courseModule.findFirst({
    where: { id: moduleId },
    include: { product: { select: { creatorId: true } } },
  });
  if (
    !mod ||
    mod.product.creatorId !== creatorId ||
    (input.expectedProductId && mod.productId !== input.expectedProductId)
  ) {
    throw new Error("الوحدة التعليمية غير موجودة");
  }

  let cleanVideoUrl: string | null = null;
  if (input.videoUrl?.trim()) {
    const check = sanitizeUrl(input.videoUrl.trim());
    if (!check.valid || !check.normalizedUrl) {
      throw new Error(check.error || "رابط الفيديو غير صالح");
    }
    cleanVideoUrl = check.normalizedUrl;
  }

  let cleanAttachment: string | null = null;
  if (input.attachmentUrl?.trim()) {
    const check = sanitizeUrl(input.attachmentUrl.trim());
    if (check.valid && check.normalizedUrl) cleanAttachment = check.normalizedUrl;
  }

  return prisma.courseLesson.create({
    data: {
      moduleId,
      title: cleanTitle,
      description: input.description?.trim() || null,
      videoUrl: cleanVideoUrl,
      contentMarkdown: input.contentMarkdown?.trim() || null,
      durationMinutes: Number(input.durationMinutes) > 0 ? Number(input.durationMinutes) : 5,
      position: 0,
      isFreePreview: Boolean(input.isFreePreview),
      attachmentUrl: cleanAttachment,
      quizJson: input.quizJson ? (input.quizJson as unknown as Prisma.InputJsonValue) : undefined,
    },
  });
}

export async function deleteCourseModule(creatorId: string, moduleId: string) {
  const mod = await prisma.courseModule.findFirst({
    where: { id: moduleId },
    include: { product: { select: { creatorId: true } } },
  });
  if (!mod || mod.product.creatorId !== creatorId) {
    throw new Error("الوحدة التعليمية غير موجودة");
  }
  return prisma.courseModule.delete({ where: { id: moduleId } });
}
