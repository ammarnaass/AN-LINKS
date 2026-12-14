"use client";

import React from "react";
import { AppCard, AppButton, AppInput } from "@/shared/ui";
import { getFontClass, toIntlLocale, useTranslation } from "@/shared/i18n";
import { Search, RefreshCw } from "lucide-react";
import { LinksModerationTable } from "./LinksModerationTable";
import { useLinksModeration } from "../../hooks/useLinksModeration";

export function LinksModerationSubTab() {
  const { t, locale, direction } = useTranslation();
  const intlLocale = toIntlLocale(locale);
  const {
    links,
    platforms,
    total,
    page,
    setPage,
    totalPages,
    isLoading,
    actionLoadingId,
    actionError,
    search,
    setSearch,
    setSearchQuery,
    platformId,
    setPlatformId,
    status,
    setStatus,
    fetchLinks,
    handleUpdateLink,
  } = useLinksModeration(t);

  return (
    <div className={`space-y-4 ${getFontClass(locale)}`} dir={direction}>
      {actionError && (
        <div className="p-3 rounded-xl bg-error/10 border border-error/25 text-error text-xs font-semibold">
          {actionError}
        </div>
      )}

      <div className="bg-surface-container-low p-4 rounded-2xl border border-outline-variant/30 space-y-3">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-on-surface">
              {t("admin.links.modTitle").replace("{count}", total.toLocaleString(intlLocale))}
            </h2>
            <p className="text-xs text-on-surface-variant">{t("admin.links.modSubtitle")}</p>
          </div>
          <AppButton
            variant="ghost"
            size="sm"
            onClick={fetchLinks}
            disabled={isLoading}
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />}
          >
            {t("admin.shell.refresh")}
          </AppButton>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-outline-variant/20">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              setSearchQuery(search);
            }}
            className="sm:col-span-2 flex items-center gap-1.5"
          >
            <AppInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("admin.links.modSearchPlaceholder")}
              className="text-xs"
            />
            <AppButton type="submit" size="sm" variant="primary">
              <Search className="w-3.5 h-3.5" />
            </AppButton>
          </form>

          <select
            value={platformId}
            onChange={(e) => {
              setPlatformId(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 text-xs rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface focus:outline-none focus:border-primary"
          >
            <option value="all">{t("admin.links.modAllPlatforms")}</option>
            {platforms.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nameAr} ({p.nameEn})
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 text-xs rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface focus:outline-none focus:border-primary"
          >
            <option value="all">{t("admin.links.modAllStatuses")}</option>
            <option value="active">{t("admin.links.modActiveOnly")}</option>
            <option value="inactive">{t("admin.links.modInactive")}</option>
            <option value="pinned">{t("admin.links.modPinned")}</option>
            <option value="archived">{t("admin.links.modArchived")}</option>
          </select>
        </div>
      </div>

      <AppCard className="p-0 overflow-hidden border border-outline-variant/30">
        <LinksModerationTable
          links={links}
          isLoading={isLoading}
          actionLoadingId={actionLoadingId}
          onUpdateLink={handleUpdateLink}
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </AppCard>
    </div>
  );
}
