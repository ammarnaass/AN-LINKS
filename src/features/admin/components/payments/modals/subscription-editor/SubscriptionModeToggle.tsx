"use client";

import React from "react";
import type { SubscriptionEditorMode } from "../../../../types/subscription-editor.types";

export interface SubscriptionModeToggleProps {
  mode: SubscriptionEditorMode;
  onModeChange: (mode: SubscriptionEditorMode) => void;
  isAr: boolean;
}

export function SubscriptionModeToggle({ mode, onModeChange, isAr }: SubscriptionModeToggleProps) {
  return (
    <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-surface-container">
      {(["GRANT", "MANUAL_PAYMENT"] as const).map((m) => (
        <button key={m} type="button" onClick={() => onModeChange(m)} className={`py-2 px-3 rounded-lg text-xs font-bold cursor-pointer transition ${mode === m ? "bg-primary text-on-primary shadow-sm" : "text-on-surface-variant hover:text-on-surface"}`}>
          {m === "GRANT" ? (isAr ? "منحة إدارية مجانية" : "Admin Grant (Free)") : (isAr ? "تسجيل دفعة خارجية بفاتورة" : "Manual Payment + Invoice")}
        </button>
      ))}
    </div>
  );
}
