import { prisma } from "@/shared/db";
import type { CourseModuleDTO } from "../types/courses.types";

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

export async function deleteCourseModule(
  creatorId: string,
  moduleId: string,
  expectedProductId?: string
) {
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
