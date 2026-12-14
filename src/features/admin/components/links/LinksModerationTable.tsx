"use client";

import React from "react";
import { AdminLinkItem } from "../../types/admin.types";
import { AppButton } from "@/shared/ui";
import { getFontClass, toIntlLocale, useTranslation } from "@/shared/i18n";
import { ChevronRight, ChevronLeft, RefreshCw } from "lucide-react";
import { LinksModerationRow } from "./LinksModerationRow";

export interface LinksModerationTableProps {
  links: AdminLinkItem[];
  isLoading: boolean;
  actionLoadingId: string | null;
  onUpdateLink: (id: string, patch: { isActive?: boolean; isPinned?: boolean; isArchived?: boolean }) => void;
  page: number;
  totalPages: number;
  onPageChange: (newPage: number) => void;
}

export function LinksModerationTable({
  links, isLoading, actionLoadingId, onUpdateLink, page, totalPages, onPageChange,
}: LinksModerationTableProps) {
  const { t, locale, direction } = useTranslation();
  const intlLocale = toIntlLocale(locale);
  const fontClass = getFontClass(locale);

  if (isLoading && links.length === 0) {
    return (
      <div className={`py-12 text-center text-on-surface-variant ${fontClass}`} dir={direction}>
        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-primary" />
        <span>{t("admin.links.modLoading")}</span>
      </div>
    );
  }

  if (links.length === 0) {
    return (
      <div className={`py-12 text-center text-on-surface-variant ${fontClass}`} dir={direction}>
        {t("admin.links.modEmpty")}
      </div>
    );
  }

  return (
    <div className={fontClass} dir={direction}>
      <div className="overflow-x-auto w-full">
        <table className="w-full min-w-[760px] text-start text-xs">
          <thead className="bg-surface-container/60 text-on-surface-variant border-b border-outline-variant/30">
            <tr>
              <th className="py-3 px-4 font-bold">{t("admin.links.modColTitle")}</th>
              <th className="py-3 px-4 font-bold">{t("admin.links.modColCreator")}</th>
              <th className="py-3 px-4 font-bold">{t("admin.links.modColPlatform")}</th>
              <th className="py-3 px-4 font-bold">{t("admin.links.modColClicks")}</th>
              <th className="py-3 px-4 font-bold">{t("admin.links.modColStatus")}</th>
              <th className="py-3 px-4 font-bold text-end">{t("admin.links.colActions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/20">
            {links.map((link) => (
              <LinksModerationRow
                key={link.id}
                link={link}
                locale={locale}
                intlLocale={intlLocale}
                actionLoadingId={actionLoadingId}
                t={t}
                onUpdateLink={onUpdateLink}
              />
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between p-3 border-t border-outline-variant/20 bg-surface-container-lowest text-xs">
          <span className="text-on-surface-variant">
            {t("admin.links.modPageOf").replace("{page}", String(page)).replace("{totalPages}", String(totalPages))}
          </span>
          <div className="flex items-center gap-1">
            <AppButton size="sm" variant="ghost" disabled={page <= 1 || isLoading} onClick={() => onPageChange(Math.max(1, page - 1))}>
              <ChevronRight className="w-4 h-4 ltr:rotate-180" />
              <span>{t("admin.users.prevPage")}</span>
            </AppButton>
            <AppButton size="sm" variant="ghost" disabled={page >= totalPages || isLoading} onClick={() => onPageChange(Math.min(totalPages, page + 1))}>
              <span>{t("admin.users.nextPage")}</span>
              <ChevronLeft className="w-4 h-4 ltr:rotate-180" />
            </AppButton>
          </div>
        </div>
      )}
    </div>
  );
}
