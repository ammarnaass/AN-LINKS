import {
  createCourseLesson,
  createCourseModule,
  deleteCourseLesson,
  deleteCourseModule,
  getCourseCurriculumForCreator,
  updateCourseLesson,
  updateCourseModule,
} from "./course-curriculum.service";
import type { CreateLessonInput } from "../types/courses.types";

export interface CurriculumRequestBody {
  kind?: string;
  moduleId?: string;
  lessonId?: string;
  title?: string;
  position?: number;
  [key: string]: unknown;
}

export interface CurriculumOutcome {
  status: number;
  payload: unknown;
}

export async function listCurriculumForCreator(creatorId: string, productId: string): Promise<CurriculumOutcome> {
  const modules = await getCourseCurriculumForCreator(creatorId, productId);
  return { status: 200, payload: { success: true, modules } };
}

export async function createCurriculumEntry(
  creatorId: string,
  productId: string,
  body: CurriculumRequestBody
): Promise<CurriculumOutcome> {
  if (body.kind === "lesson" && body.moduleId) {
    const lesson = await createCourseLesson(
      creatorId,
      body.moduleId,
      { ...body, expectedProductId: productId } as unknown as CreateLessonInput & { expectedProductId?: string }
    );
    return { status: 201, payload: { success: true, lesson } };
  }
  const mod = await createCourseModule(creatorId, productId, String(body.title || ""));
  return { status: 201, payload: { success: true, module: mod } };
}

export async function updateCurriculumEntry(
  creatorId: string,
  productId: string,
  body: CurriculumRequestBody
): Promise<CurriculumOutcome> {
  if (body.kind === "lesson" && body.lessonId) {
    const lesson = await updateCourseLesson(
      creatorId,
      String(body.lessonId),
      { ...body, expectedProductId: productId } as unknown as Partial<CreateLessonInput> & {
        position?: number;
        expectedProductId?: string;
      }
    );
    return { status: 200, payload: { success: true, lesson } };
  }
  const mod = await updateCourseModule(creatorId, String(body.moduleId || ""), {
    title: body.title,
    position: body.position,
    expectedProductId: productId,
  });
  return { status: 200, payload: { success: true, module: mod } };
}

export async function deleteCurriculumEntry(
  creatorId: string,
  productId: string,
  target: { lessonId?: string; moduleId: string }
): Promise<CurriculumOutcome> {
  if (target.lessonId) {
    await deleteCourseLesson(creatorId, target.lessonId, productId);
    return { status: 200, payload: { success: true } };
  }
  await deleteCourseModule(creatorId, target.moduleId, productId);
  return { status: 200, payload: { success: true } };
}
