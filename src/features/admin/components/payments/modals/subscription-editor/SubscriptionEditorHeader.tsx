"use client";

import React from "react";
import { X, Crown } from "lucide-react";
import type { UserSubscriptionEditorTarget } from "../../../../types/subscription-editor.types";

export interface SubscriptionEditorHeaderProps {
  target: UserSubscriptionEditorTarget;
  onClose: () => void;
}

export function SubscriptionEditorHeader({ target, onClose }: SubscriptionEditorHeaderProps) {
  return (
    <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
          <Crown className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-bold text-on-surface text-base">{target.displayName}</h3>
          <p className="text-xs font-mono text-on-surface-variant" dir="ltr">@{target.username} · {target.email}</p>
        </div>
      </div>
      <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface cursor-pointer"><X className="w-5 h-5" /></button>
    </div>
  );
}
