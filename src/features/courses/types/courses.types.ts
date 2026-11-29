export interface LessonQuizItem {
  question: string;
  options: string[];
  correctIndex: number;
}

export interface CourseLessonDTO {
  id: string;
  moduleId: string;
  title: string;
  description?: string | null;
  videoUrl?: string | null;
  contentMarkdown?: string | null;
  durationMinutes: number;
  position: number;
  isFreePreview: boolean;
  attachmentUrl?: string | null;
  quizJson?: LessonQuizItem | null;
}

export interface CourseModuleDTO {
  id: string;
  productId: string;
  title: string;
  position: number;
  lessons: CourseLessonDTO[];
}

export interface CoursePortalDataDTO {
  productId: string;
  title: string;
  description?: string | null;
  productType: string;
  price: number;
  currency: string;
  hasAccess: boolean;
  expiresAt?: string | null;
  completedLessonIds: string[];
  modules: CourseModuleDTO[];
}

export interface CreateLessonInput {
  title: string;
  description?: string;
  videoUrl?: string;
  contentMarkdown?: string;
  durationMinutes?: number;
  isFreePreview?: boolean;
  attachmentUrl?: string;
  quizJson?: LessonQuizItem | null;
}
