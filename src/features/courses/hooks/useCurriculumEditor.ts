"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { useEscapeKey } from "@/shared/ui/modal-a11y";
import type { CourseModuleDTO } from "../types/courses.types";
import { buildQuizPayload, curriculumRequest } from "../services/course-curriculum.client";

/** Manages curriculum module/lesson CRUD state for CourseCurriculumEditor. */
export function useCurriculumEditor(productId: string | null, onClose: () => void) {
  const { t } = useTranslation();
  const [modules, setModules] = useState<CourseModuleDTO[]>([]);
  const [moduleTitle, setModuleTitle] = useState("");
  const [selectedModId, setSelectedModId] = useState("");
  const [lessonTitle, setLessonTitle] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [quizQuestion, setQuizQuestion] = useState("");
  const [quizOptionsText, setQuizOptionsText] = useState("");
  const [quizCorrectIndex, setQuizCorrectIndex] = useState(0);
  const [isFreePreview, setIsFreePreview] = useState(false);
  const [loading, setLoading] = useState(false);
  const [deletingModId, setDeletingModId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEscapeKey(Boolean(productId) && !deletingModId, onClose);

  useEffect(() => {
    setSelectedModId("");
    setModules([]);
    setError(null);
  }, [productId]);

  const loadCurriculum = useCallback(async () => {
    if (!productId) return;
    setLoading(true);
    setError(null);
    try {
      const { ok, data } = await curriculumRequest<{ success?: boolean; modules?: CourseModuleDTO[]; error?: string }>(productId);
      if (ok && data?.success) {
        const mods = data.modules || [];
        setModules(mods);
        setSelectedModId((prev) => (prev && mods.some((m) => m.id === prev) ? prev : mods[0]?.id || ""));
      } else {
        setError(data?.error || t("courses.loadFailed"));
      }
    } catch {
      setError(t("courses.loadNetworkError"));
    } finally {
      setLoading(false);
    }
  }, [productId, t]);

  useEffect(() => {
    void loadCurriculum();
  }, [loadCurriculum]);

  const handleAddModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productId || !moduleTitle.trim()) return;
    setError(null);
    try {
      const { ok, data } = await curriculumRequest<{ success?: boolean; error?: string }>(productId, {
        method: "POST",
        body: JSON.stringify({ title: moduleTitle }),
      });
      if (ok && data?.success) {
        setModuleTitle("");
        await loadCurriculum();
      } else {
        setError(data?.error || t("courses.addModuleFailed"));
      }
    } catch {
      setError(t("courses.addModuleNetworkError"));
    }
  };

  const handleAddLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productId || !selectedModId || !lessonTitle.trim()) return;
    setError(null);
    const quizJson = buildQuizPayload(quizQuestion, quizOptionsText, quizCorrectIndex);
    try {
      const { ok, data } = await curriculumRequest<{ success?: boolean; error?: string }>(productId, {
        method: "POST",
        body: JSON.stringify({ kind: "lesson", moduleId: selectedModId, title: lessonTitle, videoUrl, isFreePreview, quizJson }),
      });
      if (ok && data?.success) {
        setLessonTitle("");
        setVideoUrl("");
        setQuizQuestion("");
        setQuizOptionsText("");
        setQuizCorrectIndex(0);
        setIsFreePreview(false);
        await loadCurriculum();
      } else {
        setError(data?.error || t("courses.addLessonFailed"));
      }
    } catch {
      setError(t("courses.addLessonNetworkError"));
    }
  };

  const handleConfirmDeleteModule = async () => {
    if (!productId || !deletingModId) return;
    setIsDeleting(true);
    setError(null);
    try {
      const { ok, data } = await curriculumRequest<{ success?: boolean; error?: string }>(productId, {
        method: "DELETE",
        query: `moduleId=${encodeURIComponent(deletingModId)}`,
      });
      if (!ok || !data?.success) {
        setError(data?.error || t("courses.deleteModuleFailed"));
        return;
      }
      setDeletingModId(null);
      await loadCurriculum();
    } catch {
      setError(t("courses.deleteModuleNetworkError"));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleUpdateLesson = async (lessonId: string, nextTitle: string) => {
    if (!productId) return;
    setError(null);
    const { ok, data } = await curriculumRequest<{ success?: boolean; error?: string }>(productId, {
      method: "PATCH",
      body: JSON.stringify({ kind: "lesson", lessonId, title: nextTitle }),
    });
    if (!ok || !data?.success) {
      setError(data?.error || t("courses.updateLessonFailed"));
      return;
    }
    await loadCurriculum();
  };

  const handleDeleteLesson = async (lessonId: string) => {
    if (!productId) return;
    setError(null);
    const { ok, data } = await curriculumRequest<{ success?: boolean; error?: string }>(productId, {
      method: "DELETE",
      query: `lessonId=${encodeURIComponent(lessonId)}`,
    });
    if (!ok || !data?.success) {
      setError(data?.error || t("courses.deleteLessonFailed"));
      return;
    }
    await loadCurriculum();
  };

  return {
    modules, moduleTitle, setModuleTitle, selectedModId, setSelectedModId, lessonTitle, setLessonTitle,
    videoUrl, setVideoUrl, quizQuestion, setQuizQuestion, quizOptionsText, setQuizOptionsText,
    quizCorrectIndex, setQuizCorrectIndex, isFreePreview, setIsFreePreview, loading,
    deletingModId, setDeletingModId, isDeleting, error,
    handleAddModule, handleAddLesson, handleConfirmDeleteModule, handleUpdateLesson, handleDeleteLesson,
  };
}
