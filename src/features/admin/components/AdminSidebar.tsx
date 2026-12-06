"use client";

import React from "react";
import { AdminTabKey } from "../types/admin.types";
import { getFontClass, useTranslation } from "@/shared/i18n";
import {
  AdminSidebarHeader,
  AdminSidebarNavList,
  AdminSidebarFooter,
} from "./sidebar";

export interface AdminSidebarProps {
  activeTab: AdminTabKey;
  onTabChange: (tab: AdminTabKey) => void;
  usersCount?: number;
  sessionsCount?: number;
  pendingReportsCount?: number;
  linksCount?: number;
  plansCount?: number;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function AdminSidebar({
  activeTab,
  onTabChange,
  usersCount = 0,
  sessionsCount = 0,
  pendingReportsCount = 0,
  linksCount = 0,
  plansCount = 0,
  isOpenMobile = false,
  onCloseMobile,
  isCollapsed = false,
  onToggleCollapse,
}: AdminSidebarProps) {
  const { locale, direction } = useTranslation();
  const fontClass = getFontClass(locale);

  const renderSidebarContent = (isCollapsedView: boolean) => (
    <div className={`flex flex-col h-full bg-surface-container-lowest border-e border-outline-variant/20 ${fontClass}`} dir={direction}>
      <AdminSidebarHeader
        isCollapsedView={isCollapsedView}
        onCloseMobile={onCloseMobile}
        onToggleCollapse={onToggleCollapse}
      />
      <AdminSidebarNavList
        activeTab={activeTab}
        onTabChange={onTabChange}
        isCollapsedView={isCollapsedView}
        onCloseMobile={onCloseMobile}
        usersCount={usersCount}
        sessionsCount={sessionsCount}
        pendingReportsCount={pendingReportsCount}
        linksCount={linksCount}
        plansCount={plansCount}
      />
      <AdminSidebarFooter isCollapsedView={isCollapsedView} />
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block ${
          isCollapsed ? "w-20" : "w-72"
        } shrink-0 h-screen sticky top-0 z-30 transition-all duration-300`}
      >
        {renderSidebarContent(isCollapsed)}
      </aside>

      {isOpenMobile && (
        <div className={`fixed inset-0 z-50 lg:hidden ${fontClass}`} dir={direction}>
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity"
            onClick={onCloseMobile}
          />
          <div className="fixed inset-y-0 start-0 w-72 bg-surface-container-lowest shadow-2xl z-10 animate-in rtl:slide-in-from-right ltr:slide-in-from-left duration-200">
            {renderSidebarContent(false)}
          </div>
        </div>
      )}
    </>
  );
}
