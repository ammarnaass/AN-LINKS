"use client";

import React from "react";
import { Pin, Archive, Palette } from "lucide-react";
import { LinkData } from "../types/links.types";

interface LinkCardBadgesProps {
  link: LinkData;
  hasCustomStyles: boolean;
}

/** Status and type badges displayed above a link card title. */
export function LinkCardBadges({ link, hasCustomStyles }: LinkCardBadgesProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {link.type === "HEADER" && (
        <span className="px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-400 border border-blue-500/30 text-[11px] font-semibold">
          عنوان قسم
        </span>
      )}
      {link.type === "YOUTUBE" && (
        <span className="px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 border border-red-500/30 text-[11px] font-semibold">
          يوتيوب
        </span>
      )}
      {link.type === "SPOTIFY" && (
        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[11px] font-semibold">
          سبوتيفاي
        </span>
      )}
      {link.isPinned && (
        <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/30 text-[11px] font-semibold flex items-center gap-1">
          <Pin className="w-3 h-3 fill-current" />
          <span>مثبت</span>
        </span>
      )}
      {link.isArchived && (
        <span className="px-2 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant border border-outline-variant/40 text-[11px] font-semibold flex items-center gap-1">
          <Archive className="w-3 h-3" />
          <span>مؤرشف</span>
        </span>
      )}
      {hasCustomStyles && (
        <span className="px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/25 text-[11px] font-semibold flex items-center gap-1">
          <Palette className="w-3 h-3" />
          <span>مظهر مخصص</span>
        </span>
      )}
      {!link.isActive && (
        <span className="px-2 py-0.5 rounded-full bg-error-container/20 text-error text-[11px]">
          مسودة مخفية
        </span>
      )}
    </div>
  );
}
