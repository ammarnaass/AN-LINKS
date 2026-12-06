"use client";

import React from "react";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { useActiveNotifications } from "../hooks/useActiveNotifications";
import { NotificationToast } from "./NotificationToast";
import type { ActiveNotificationDto } from "../types/notification.types";

const POSITION_CLASSES: Record<string, string> = {
  TOP_LEFT: "top-6 inset-x-4 sm:inset-x-auto sm:end-6",
  TOP_RIGHT: "top-6 inset-x-4 sm:inset-x-auto sm:start-6",
  BOTTOM_CENTER: "bottom-20 sm:bottom-6 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 w-full max-w-md px-4 sm:px-0",
  BOTTOM_RIGHT: "bottom-20 inset-x-4 sm:inset-x-auto sm:bottom-6 sm:start-6",
  BOTTOM_LEFT: "bottom-20 inset-x-4 sm:inset-x-auto sm:bottom-6 sm:end-6",
};

const POSITION_ANIMATIONS: Record<string, string> = {
  TOP_RIGHT: "slide-in-from-top",
  BOTTOM_RIGHT: "slide-in-from-bottom",
  BOTTOM_CENTER: "slide-in-from-bottom",
  TOP_LEFT: "slide-in-from-top",
  BOTTOM_LEFT: "slide-in-from-bottom",
};

export function NotificationToastContainer() {
  const { t, locale } = useTranslation();
  const { notifications, dismiss, handleClickAction } = useActiveNotifications();

  if (!notifications || notifications.length === 0) {
    return null;
  }

  const grouped = new Map<string, ActiveNotificationDto[]>();
  for (const item of notifications) {
    const pos = POSITION_CLASSES[item.position] ? item.position : "BOTTOM_LEFT";
    const list = grouped.get(pos) ?? [];
    list.push(item);
    grouped.set(pos, list);
  }

  return (
    <>
      {Array.from(grouped.entries()).map(([position, items]) => (
        <div
          key={position}
          aria-live="polite"
          aria-label={t("notifications.liveRegionLabel")}
          className={`fixed ${POSITION_CLASSES[position]} z-40 flex flex-col gap-3 pointer-events-none max-w-full sm:max-w-md animate-in ${POSITION_ANIMATIONS[position] || "slide-in-from-bottom"} duration-300 ${getFontClass(locale)}`}
        >
          {items.map((item) => (
            <NotificationToast
              key={item.id}
              notification={item}
              onDismiss={dismiss}
              onActionClick={handleClickAction}
            />
          ))}
        </div>
      ))}
    </>
  );
}
