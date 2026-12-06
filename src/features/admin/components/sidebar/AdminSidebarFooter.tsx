"use client";

import React from "react";
import Link from "next/link";
import { LayoutDashboard, Globe } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

export interface AdminSidebarFooterProps {
  isCollapsedView: boolean;
}

export function AdminSidebarFooter({ isCollapsedView }: AdminSidebarFooterProps) {
  const { t } = useTranslation();
  const linkBaseClass = `flex items-center rounded-xl text-xs font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-all ${
    isCollapsedView ? "w-12 h-10 mx-auto justify-center px-0" : "gap-2.5 px-3 py-2"
  }`;

  return (
    <div className={`${isCollapsedView ? "p-2" : "p-3"} border-t border-outline-variant/15 space-y-1`}>
      {isCollapsedView ? (
        <div className="my-2 border-t border-outline-variant/15" aria-hidden="true" />
      ) : (
        <div className="px-3 py-1 text-[10px] font-bold text-outline uppercase tracking-wider">
          {t("admin.shell.sectionQuickNav")}
        </div>
      )}
      <Link href="/dashboard" title={t("admin.shell.creatorDashboard")} aria-label={t("admin.shell.creatorDashboard")} className={linkBaseClass}>
        <LayoutDashboard className="w-4 h-4 shrink-0 text-primary" />
        {!isCollapsedView && <span>{t("admin.shell.creatorDashboard")}</span>}
      </Link>
      <Link href="/" title={t("admin.shell.mainSite")} aria-label={t("admin.shell.mainSite")} className={linkBaseClass}>
        <Globe className="w-4 h-4 shrink-0 text-secondary" />
        {!isCollapsedView && <span>{t("admin.shell.mainSite")}</span>}
      </Link>
    </div>
  );
}
