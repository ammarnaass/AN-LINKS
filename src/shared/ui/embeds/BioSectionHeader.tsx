"use client";

import React from "react";

export function BioSectionHeader({ title }: { title: string }) {
  return (
    <div className="w-full my-3 flex items-center justify-center gap-3">
      <div className="h-[1px] flex-1 bg-outline-variant/30" />
      <span className="text-xs font-bold tracking-wider px-3.5 py-1 rounded-full bg-surface-container-high/70 text-on-surface border border-outline-variant/30 shadow-xs">
        {title}
      </span>
      <div className="h-[1px] flex-1 bg-outline-variant/30" />
    </div>
  );
}
