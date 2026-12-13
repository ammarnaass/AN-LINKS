"use client";

import React from "react";
import {
  Megaphone,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Sparkles,
  Bell,
} from "lucide-react";

const ICON_MAP = {
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Sparkles,
  Bell,
  Megaphone,
} as const;

export function NotificationIconBadge({
  iconName,
  accentColor,
}: {
  iconName: string;
  accentColor: string;
}) {
  const Icon = ICON_MAP[iconName as keyof typeof ICON_MAP] || Megaphone;
  return (
    <div
      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border shadow-sm transition-transform group-hover:scale-105"
      style={{
        color: accentColor,
        borderColor: `${accentColor}40`,
        backgroundColor: `${accentColor}15`,
      }}
    >
      <Icon className="w-5 h-5 shrink-0" />
    </div>
  );
}
