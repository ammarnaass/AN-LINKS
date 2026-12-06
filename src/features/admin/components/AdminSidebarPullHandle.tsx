"use client";

import React, { useRef } from "react";
import { ChevronLeft } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

export interface AdminSidebarPullHandleProps {
  isOpen: boolean;
  onOpen: () => void;
  className?: string;
}

/**
 * Mobile edge pull handle component for the admin sidebar drawer.
 * Uses logical CSS (`start-0`, `rounded-e-xl`) for both RTL and LTR mobile gestures.
 */
export function AdminSidebarPullHandle({
  isOpen,
  onOpen,
  className = "",
}: AdminSidebarPullHandleProps) {
  const { t, direction } = useTranslation();
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  if (isOpen) {
    return null;
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
      e.preventDefault();
      onOpen();
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches && e.touches.length > 0) {
      touchStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
      };
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchStartRef.current) return;
    const touch = e.changedTouches && e.changedTouches[0];
    if (!touch) {
      touchStartRef.current = null;
      return;
    }

    const deltaX = touch.clientX - touchStartRef.current.x;
    const deltaY = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(deltaY) > Math.abs(deltaX)) {
      return;
    }

    const inwardTriggered = direction === "ltr" ? deltaX > 25 : deltaX < -25;
    if (inwardTriggered) {
      onOpen();
    }
  };

  const handleTouchCancel = () => {
    touchStartRef.current = null;
  };

  const baseClasses =
    "fixed start-0 top-1/2 -translate-y-1/2 z-40 lg:hidden flex items-center justify-center w-6 h-14 bg-primary text-on-primary rounded-e-xl shadow-lg border-e border-y border-outline-variant/30 cursor-pointer select-none transition-all active:scale-95 hover:w-7";

  const resolvedClassName = className ? `${baseClasses} ${className}` : baseClasses;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={t("admin.shell.openMenu")}
      title={t("admin.shell.openMenu")}
      className={resolvedClassName}
      onClick={onOpen}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
    >
      <ChevronLeft className="w-4 h-4 text-on-primary ltr:rotate-180" aria-hidden="true" />
    </div>
  );
}

export default AdminSidebarPullHandle;
