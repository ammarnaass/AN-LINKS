import { postJson } from "@/shared/lib/api-client";

export async function curriculumRequest<T = Record<string, unknown>>(
  productId: string,
  options?: RequestInit & { query?: string }
): Promise<{ ok: boolean; data: T | null }> {
  const qs = options?.query ? `?${options.query}` : "";
  const res = await fetch(`/api/courses/${encodeURIComponent(productId)}/curriculum${qs}`, {
    method: options?.method || "GET",
    headers: options?.body ? { "Content-Type": "application/json" } : undefined,
    body: options?.body,
  });
  const data = (await res.json().catch(() => null)) as T | null;
  return { ok: res.ok, data };
}

export function buildQuizPayload(question: string, optionsText: string, correctIndex: number) {
  const opts = optionsText.split(/[،,]/).map((s) => s.trim()).filter(Boolean);
  if (!question.trim() || opts.length < 2) return null;
  const boundedIndex = Math.min(Math.max(0, correctIndex), opts.length - 1);
  return { question: question.trim(), options: opts, correctIndex: boundedIndex };
}

export function issueCourseCertificate(
  productId: string,
  token: string | undefined,
  studentName: string
) {
  return postJson<{
    success?: boolean;
    certificate?: { certificateCode?: string };
    verifyUrl?: string;
    error?: string;
  }>(`/api/learn/${encodeURIComponent(productId)}/certificate`, { token, studentName });
}

export function toggleCourseLessonCompletion(
  productId: string,
  token: string,
  lessonId: string,
  completed: boolean
) {
  return postJson<{ success?: boolean; completedLessonIds?: string[]; error?: string }>(
    `/api/learn/${encodeURIComponent(productId)}`,
    { token, lessonId, completed }
  );
}

export function saveCurriculumModuleRequest(productId: string, title: string) {
  return curriculumRequest<{ success?: boolean; error?: string }>(productId, {
    method: "POST",
    body: JSON.stringify({ title }),
  });
}

export function saveCurriculumLessonRequest(
  productId: string,
  payload: { moduleId: string; title: string; videoUrl: string; isFreePreview: boolean; quizJson: ReturnType<typeof buildQuizPayload> }
) {
  return curriculumRequest<{ success?: boolean; error?: string }>(productId, {
    method: "POST",
    body: JSON.stringify({ kind: "lesson", ...payload }),
  });
}

export function deleteCurriculumModuleRequest(productId: string, moduleId: string) {
  return curriculumRequest<{ success?: boolean; error?: string }>(productId, {
    method: "DELETE",
    query: `moduleId=${encodeURIComponent(moduleId)}`,
  });
}

export function patchCurriculumLessonRequest(productId: string, lessonId: string, title: string) {
  return curriculumRequest<{ success?: boolean; error?: string }>(productId, {
    method: "PATCH",
    body: JSON.stringify({ kind: "lesson", lessonId, title }),
  });
}

export function deleteCurriculumLessonRequest(productId: string, lessonId: string) {
  return curriculumRequest<{ success?: boolean; error?: string }>(productId, {
    method: "DELETE",
    query: `lessonId=${encodeURIComponent(lessonId)}`,
  });
}
