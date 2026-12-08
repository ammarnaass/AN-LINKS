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

export async function deleteCourseModule(creatorId: string, moduleId: string, expectedProductId?: string) {
  const mod = await prisma.courseModule.findFirst({
    where: { id: moduleId },
    include: { product: { select: { creatorId: true } } },
  });
  if (
    !mod ||
    mod.product.creatorId !== creatorId ||
    (expectedProductId && mod.productId !== expectedProductId)
  ) {
    throw new Error("الوحدة التعليمية غير موجودة");
  }
  return prisma.courseModule.delete({ where: { id: moduleId } });
}

export async function updateCourseModule(
  creatorId: string,
  moduleId: string,
  input: { title?: string; position?: number; expectedProductId?: string }
) {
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
  const cleanTitle = typeof input.title === "string" ? input.title.trim() : undefined;
  if (typeof input.title === "string" && !cleanTitle) {
    throw new Error("عنوان الوحدة التعليمية مطلوب");
  }
  return prisma.courseModule.update({
    where: { id: moduleId },
    data: {
      ...(cleanTitle ? { title: cleanTitle } : {}),
      ...(typeof input.position === "number" && Number.isFinite(input.position)
        ? { position: Math.max(0, Math.floor(input.position)) }
        : {}),
    },
  });
}

export async function updateCourseLesson(
  creatorId: string,
  lessonId: string,
  input: Partial<CreateLessonInput> & { position?: number; expectedProductId?: string }
) {
  const lesson = await prisma.courseLesson.findFirst({
    where: { id: lessonId },
    include: { module: { select: { productId: true, product: { select: { creatorId: true } } } } },
  });
  if (
    !lesson ||
    lesson.module.product.creatorId !== creatorId ||
    (input.expectedProductId && lesson.module.productId !== input.expectedProductId)
  ) {
    throw new Error("الدرس غير موجود");
  }
  const cleanTitle = typeof input.title === "string" ? input.title.trim() : undefined;
  if (typeof input.title === "string" && !cleanTitle) {
    throw new Error("عنوان الدرس مطلوب");
  }
  let cleanVideoUrl: string | null | undefined;
  if (typeof input.videoUrl !== "undefined") {
    if (!input.videoUrl?.trim()) {
      cleanVideoUrl = null;
    } else {
      const check = sanitizeUrl(input.videoUrl.trim());
      if (!check.valid || !check.normalizedUrl) {
        throw new Error(check.error || "رابط الفيديو غير صالح");
      }
      cleanVideoUrl = check.normalizedUrl;
    }
  }
  return prisma.courseLesson.update({
    where: { id: lessonId },
    data: {
      ...(cleanTitle ? { title: cleanTitle } : {}),
      ...(cleanVideoUrl !== undefined ? { videoUrl: cleanVideoUrl } : {}),
      ...(typeof input.isFreePreview === "boolean" ? { isFreePreview: input.isFreePreview } : {}),
      ...(typeof input.position === "number" && Number.isFinite(input.position)
        ? { position: Math.max(0, Math.floor(input.position)) }
        : {}),
      ...(input.quizJson !== undefined
        ? {
            quizJson: input.quizJson
              ? (input.quizJson as unknown as Prisma.InputJsonValue)
              : Prisma.JsonNull,
          }
        : {}),
    },
  });
}

export async function deleteCourseLesson(creatorId: string, lessonId: string, expectedProductId?: string) {
  const lesson = await prisma.courseLesson.findFirst({
    where: { id: lessonId },
    include: { module: { select: { productId: true, product: { select: { creatorId: true } } } } },
  });
  if (
    !lesson ||
    lesson.module.product.creatorId !== creatorId ||
    (expectedProductId && lesson.module.productId !== expectedProductId)
  ) {
    throw new Error("الدرس غير موجود");
  }
  return prisma.courseLesson.delete({ where: { id: lessonId } });
}
