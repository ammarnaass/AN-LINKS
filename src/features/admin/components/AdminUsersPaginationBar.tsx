"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AdminUsersPagination } from "../types/admin.types";

export interface AdminUsersPaginationBarProps {
  pagination: AdminUsersPagination;
  isLoading?: boolean;
  onPageChange?: (page: number) => void;
}

/** RTL/LTR pagination footer for AdminUsersTab showing total count and page controls. */
export function AdminUsersPaginationBar({
  pagination,
  isLoading = false,
  onPageChange,
}: AdminUsersPaginationBarProps) {
  const { t } = useTranslation();
  const safeTotalPages = Math.max(1, pagination.totalPages);
  const canPrev = pagination.page > 1 && !isLoading;
  const canNext = pagination.page < safeTotalPages && !isLoading;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-surface-container-low border border-outline-variant/30 text-xs">
      <div className="text-on-surface-variant font-medium text-start">
        {t("admin.users.totalUsersLabel")}{" "}
        <span className="font-mono font-bold text-on-surface">{pagination.totalCount}</span>
      </div>

      <div className="flex items-center gap-2 self-end sm:self-auto">
        <button
          type="button"
          disabled={!canPrev}
          onClick={() => onPageChange?.(pagination.page - 1)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 font-bold text-on-surface disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
        >
          <ChevronRight className="w-3.5 h-3.5 rtl:rotate-0 ltr:rotate-180" />
          <span>{t("admin.users.prevPage")}</span>
        </button>

        <span className="px-2.5 py-1 rounded-lg bg-surface-container text-on-surface font-mono font-bold">
          {pagination.page} / {safeTotalPages}
        </span>

        <button
          type="button"
          disabled={!canNext}
          onClick={() => onPageChange?.(pagination.page + 1)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 font-bold text-on-surface disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
        >
          <span>{t("admin.users.nextPage")}</span>
          <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-0 ltr:rotate-180" />
        </button>
      </div>
    </div>
  );
}
