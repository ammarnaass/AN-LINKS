"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";

export default function DashboardLoading() {
  const { direction } = useTranslation();

  return (
    <div className="space-y-6 animate-pulse" dir={direction}>
      <div className="h-24 rounded-2xl bg-surface-container-high border border-outline-variant/20" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="h-16 rounded-2xl bg-surface-container-low" />
        <div className="h-16 rounded-2xl bg-surface-container-low" />
        <div className="h-16 rounded-2xl bg-surface-container-low" />
        <div className="h-16 rounded-2xl bg-surface-container-low" />
      </div>
      <div className="h-96 rounded-2xl bg-surface-container-low border border-outline-variant/20" />
    </div>
  );
}
