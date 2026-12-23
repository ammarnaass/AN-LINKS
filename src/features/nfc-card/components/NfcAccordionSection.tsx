"use client";

import React from "react";
import { ChevronDown, type LucideIcon } from "lucide-react";

interface NfcAccordionSectionProps {
  title: string;
  icon: LucideIcon;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  contentClassName?: string;
}

export function NfcAccordionSection({
  title,
  icon: Icon,
  isOpen,
  onToggle,
  children,
  contentClassName = "px-4 pb-4 border-t border-outline-variant/15 pt-3",
}: NfcAccordionSectionProps) {
  return (
    <div className="rounded-2xl border border-outline-variant/20 bg-surface-container-lowest/40 overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-on-surface cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <Icon className="w-4 h-4 text-primary" />
          <span>{title}</span>
        </span>
        <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>
      {isOpen && <div className={contentClassName}>{children}</div>}
    </div>
  );
}
