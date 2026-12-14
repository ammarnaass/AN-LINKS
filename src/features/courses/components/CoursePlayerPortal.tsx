"use client";

import React from "react";
import { CoursePortalView } from "./CoursePortalView";
import { fetchCoursePortal, useCoursePlayerPortal } from "../hooks/useCoursePlayerPortal";

export { CoursePortalView, fetchCoursePortal };

interface CoursePlayerPortalProps {
  productId: string;
  token?: string;
}

export function CoursePlayerPortal({ productId, token }: CoursePlayerPortalProps) {
  const {
    portal,
    activeLesson,
    setActiveLesson,
    loading,
    error,
    showCert,
    setShowCert,
    loadPortal,
    handleToggleComplete,
  } = useCoursePlayerPortal(productId, token);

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
