"use client";

import React from "react";
import { Send, X } from "lucide-react";

interface NewsletterBroadcastHeaderProps {
  titleId: string;
  title: string;
  subtitle: string;
  closeLabel: string;
  onClose: () => void;
}

export function NewsletterBroadcastHeader({
  titleId,
  title,
  subtitle,
  closeLabel,
  onClose,
}: NewsletterBroadcastHeaderProps) {
  return (
    <div className="flex items-center justify-between p-5 border-b border-outline-variant/20">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
          <Send className="w-4 h-4" />
        </div>
        <div>
          <h3 id={titleId} className="text-sm font-bold text-on-surface">
            {title}
          </h3>
          <p className="text-[11px] text-on-surface-variant">{subtitle}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={closeLabel}
        className="p-1.5 rounded-xl hover:bg-surface-container text-on-surface-variant hover:text-on-surface transition"
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}
