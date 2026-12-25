"use client";

import React from "react";
import Link from "next/link";
import { RefreshCw, Menu, ChevronLeft, ChevronRight, LayoutDashboard } from "lucide-react";
import { LanguageSwitcher, ThemeToggle } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";
import { UserNavDropdown } from "@/features/auth";

interface AdminShellHeaderProps {
  activeTab: string;
  isCollapsed: boolean;
  toggleCollapse: () => void;
  openMobile: () => void;
  isLoading: boolean;
  reload: () => void;
}

export function AdminShellHeader({
  activeTab,
  isCollapsed,
  toggleCollapse,
  openMobile,
  isLoading,
  reload,
}: AdminShellHeaderProps) {
  const { t } = useTranslation();

  return (
    <header className="sticky top-0 z-20 bg-surface-container-lowest/80 backdrop-blur-xl border-b border-outline-variant/20 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-2">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={openMobile}
          className="lg:hidden p-2 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface transition cursor-pointer shrink-0"
          title={t("admin.shell.openMenu")}
          aria-label={t("admin.shell.openMenu")}
        >
          <Menu className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={toggleCollapse}
          className="hidden lg:flex items-center justify-center p-2 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition cursor-pointer shrink-0"
          title={isCollapsed ? t("admin.shell.expandSidebar") : t("admin.shell.collapseSidebar")}
          aria-label={isCollapsed ? t("admin.shell.expandSidebar") : t("admin.shell.collapseSidebar")}
        >
          {isCollapsed ? <ChevronLeft className="w-5 h-5 ltr:rotate-180" /> : <ChevronRight className="w-5 h-5 ltr:rotate-180" />}
        </button>
        <div className="min-w-0">
          <span className="text-xs text-on-surface-variant font-medium">{t("admin.shell.headerPrefix")} &gt; </span>
          <h1 className="inline-block font-black text-sm sm:text-base text-on-surface truncate">
            {t(`admin.shell.tabTitles.${activeTab}`)}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-high hover:bg-surface-container text-on-surface text-xs font-bold transition-all border border-outline-variant/30"
          title={t("admin.shell.creatorDashboard")}
        >
          <LayoutDashboard className="w-3.5 h-3.5 text-primary" />
          <span className="hidden sm:inline">{t("admin.shell.creatorDashboard")}</span>
        </Link>
        <button
          type="button"
          onClick={reload}
          disabled={isLoading}
          className="p-2 rounded-xl bg-surface-container-high hover:bg-surface-container text-on-surface-variant transition cursor-pointer"
          title={t("admin.shell.refreshData")}
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
        </button>
        <LanguageSwitcher variant="minimal" />
        <ThemeToggle />
        <UserNavDropdown />
      </div>
    </header>
  );
}
