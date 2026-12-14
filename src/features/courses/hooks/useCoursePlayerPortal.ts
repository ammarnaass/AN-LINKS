"use client";

import { useCallback, useEffect, useState } from "react";
import { CourseLessonDTO, CoursePortalDataDTO } from "../types/courses.types";
import { fetchCoursePortal } from "../services/course-portal.client";
import { toggleCourseLessonCompletion } from "../services/course-curriculum.client";

export { fetchCoursePortal };

/** Loads course portal modules and tracks lesson completion toggles. */
export function useCoursePlayerPortal(productId: string, token?: string) {
  const [portal, setPortal] = useState<CoursePortalDataDTO | null>(null);
  const [activeLesson, setActiveLesson] = useState<CourseLessonDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCert, setShowCert] = useState(false);

  const loadPortal = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchCoursePortal(productId, token);
    if (res.portal) {
      setPortal(res.portal);
      setActiveLesson(res.portal.modules?.[0]?.lessons?.[0] || null);
    } else {
      setPortal(null);
      setError(res.error);
    }
    setLoading(false);
  }, [productId, token]);

  useEffect(() => {
    void loadPortal();
  }, [loadPortal]);

  const handleToggleComplete = async (lessonId: string) => {
    if (!portal || !token) return;
    const isCompleted = portal.completedLessonIds.includes(lessonId);
    try {
      const { ok, data } = await toggleCourseLessonCompletion(
        productId,
        token,
        lessonId,
        !isCompleted
      );
      if (ok && data.success) {
        setPortal({ ...portal, completedLessonIds: data.completedLessonIds || [] });
      }
    } catch {
      // Ignore transient toggle failure without breaking portal view
    }
  };

  return {
    portal,
    activeLesson,
    setActiveLesson,
    loading,
    error,
    showCert,
    setShowCert,
    loadPortal,
    handleToggleComplete,
  };
}
