"use client";

import React from "react";
import { AppButton } from "@/shared/ui";
import { Plus, RefreshCw } from "lucide-react";

interface PlatformsCatalogToolbarProps {
  title: string;
  subtitle: string;
  refreshLabel: string;
  addLabel: string;
  isLoading: boolean;
  onRefresh: () => void;
  onAdd: () => void;
}

export function PlatformsCatalogToolbar({
  title,
  subtitle,
  refreshLabel,
  addLabel,
  isLoading,
  onRefresh,
  onAdd,
}: PlatformsCatalogToolbarProps) {
  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-surface-container-low p-4 rounded-2xl border border-outline-variant/30">
      <div>
        <h2 className="text-sm sm:text-base font-bold text-on-surface">{title}</h2>
        <p className="text-xs text-on-surface-variant">{subtitle}</p>
      </div>
      <div className="flex items-center gap-2">
        <AppButton
          variant="ghost"
          size="sm"
          onClick={onRefresh}
          disabled={isLoading}
          leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />}
        >
          {refreshLabel}
        </AppButton>
        <AppButton
          variant="primary"
          size="sm"
          onClick={onAdd}
          leftIcon={<Plus className="w-3.5 h-3.5" />}
        >
          {addLabel}
        </AppButton>
      </div>
    </div>
  );
}
