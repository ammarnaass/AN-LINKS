"use client";

import React from "react";
import { AppCard } from "@/shared/ui";

export interface AnalyticsKpiCardProps {
  className: string;
  title: string;
  icon: React.ReactNode;
  iconToneClassName: string;
  children: React.ReactNode;
}

export function AnalyticsKpiCard({
  className,
  title,
  icon,
  iconToneClassName,
  children,
}: AnalyticsKpiCardProps) {
  return (
    <AppCard className={className}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold text-on-surface-variant">{title}</span>
        <div className={`w-8 h-8 rounded-xl ${iconToneClassName} flex items-center justify-center`}>
          {icon}
        </div>
      </div>
      {children}
    </AppCard>
  );
}
