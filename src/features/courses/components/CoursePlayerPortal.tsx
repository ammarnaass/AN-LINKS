"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CourseLessonDTO, CoursePortalDataDTO } from "../types/courses.types";
import { CoursePortalView } from "./CoursePortalView";
import { fetchCoursePortal } from "../services/course-portal.client";
import { toggleCourseLessonCompletion } from "../services/course-curriculum.client";

export { CoursePortalView, fetchCoursePortal };

interface CoursePlayerPortalProps {
  productId: string;
  token?: string;
}

export function CoursePlayerPortal({ productId, token }: CoursePlayerPortalProps) {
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

  return (
    <CoursePortalView
      productId={productId}
      token={token}
      portal={portal}
      activeLesson={activeLesson}
      loading={loading}
      error={error}
      showCert={showCert}
      onRetry={() => void loadPortal()}
      onSelectLesson={setActiveLesson}
      onToggleComplete={(id) => void handleToggleComplete(id)}
      onOpenCert={() => setShowCert(true)}
      onCloseCert={() => setShowCert(false)}
    />
  );
}
