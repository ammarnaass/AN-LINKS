"use client";

import React from "react";
import { ChevronDown, type LucideIcon } from "lucide-react";

interface AppearanceAccordionSectionProps {
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

export function AppearanceAccordionSection({
  title,
  subtitle,
  icon: Icon,
  isOpen,
  onToggle,
  children,
}: AppearanceAccordionSectionProps) {
  return (
    <section className="bg-surface-container-low rounded-2xl border border-outline-variant/30 shadow-lg overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full px-5 py-4 flex items-center justify-between gap-3 text-start cursor-pointer hover:bg-surface-container/40 transition"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Icon className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h3 className="font-bold text-on-surface text-sm truncate">{title}</h3>
            {subtitle && <p className="text-[11px] text-on-surface-variant truncate">{subtitle}</p>}
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-on-surface-variant shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
      {isOpen && (
        <div className="px-5 pb-5 pt-4 border-t border-outline-variant/15 space-y-4">
          {children}
        </div>
      )}
    </section>
  );
}
