"use client";

import React from "react";
import { ArrowUp, ArrowDown, GripVertical } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

/** Vertical reorder arrow & drag handle rail on left/start edge of LinkCardItem. */
export function LinkCardMoveRail({
  index,
  totalCount,
  onMove,
}: {
  index: number;
  totalCount: number;
  onMove: (index: number, direction: "up" | "down") => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-center gap-0.5 mt-0.5 text-on-surface-variant">
      <button
        type="button"
        onClick={() => onMove(index, "up")}
        disabled={index === 0}
        title={t("links.moveUp")}
        aria-label={t("links.moveUp")}
        className="p-1 rounded hover:bg-surface-container-highest hover:text-on-surface disabled:opacity-20 transition"
      >
        <ArrowUp className="w-3.5 h-3.5" />
      </button>
      <GripVertical className="w-4 h-4 text-outline cursor-grab" />
      <button
        type="button"
        onClick={() => onMove(index, "down")}
        disabled={index === totalCount - 1}
        title={t("links.moveDown")}
        aria-label={t("links.moveDown")}
        className="p-1 rounded hover:bg-surface-container-highest hover:text-on-surface disabled:opacity-20 transition"
      >
        <ArrowDown className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
