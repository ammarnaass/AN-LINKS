"use client";

import React from "react";
import Link from "next/link";
import { RefreshCw, Menu, ChevronLeft, ChevronRight, LayoutDashboard } from "lucide-react";
import { LanguageSwitcher, ThemeToggle } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { UserNavDropdown } from "@/features/auth";
import { ADMIN_FINANCIAL_SLICE_CONFIG } from "../constants/admin-financial-slices";
import { DEFAULT_PLATFORM_SETTINGS } from "@/shared/constants/platform-defaults";
import { useAdminConsole } from "../hooks/useAdminConsole";
import { useAdminSidebar } from "../hooks/useAdminSidebar";
import { AdminSidebar } from "./AdminSidebar";
import { AdminSidebarPullHandle } from "./AdminSidebarPullHandle";
import { AdminAnalyticsSkeleton } from "./AdminAnalyticsSkeleton";
import { AdminAnalyticsTab } from "./AdminAnalyticsTab";
import { AdminUsersTab } from "./AdminUsersTab";
import { AdminSessionsTab } from "./AdminSessionsTab";
import { AdminFinancialsContainer } from "./payments/AdminFinancialsContainer";
import { AdminSubscriptionsContainer } from "./subscriptions/AdminSubscriptionsContainer";
import { AdminBookingsTab } from "./bookings/AdminBookingsTab";
import { AdminNfcOrdersTab } from "./nfc/AdminNfcOrdersTab";
import { AdminLinksContainer } from "./links/AdminLinksContainer";
import { AdminSettingsTab } from "./AdminSettingsTab";
import { AdminAuthProvidersTab } from "./AdminAuthProvidersTab";
import { AdminNotificationsTab } from "./notifications/AdminNotificationsTab";
import { AdminNewsletterTab } from "./newsletter/AdminNewsletterTab";
import { AdminReportsTab } from "./AdminReportsTab";

/** Top-level interactive shell for the Super Admin Console. */
export function AdminConsoleShell() {
  const { t, locale, direction } = useTranslation();
  const { isCollapsed, isMobileOpen, toggleCollapse, openMobile, closeMobile } = useAdminSidebar();
  const {
    activeTab, setActiveTab, isLoading, isLoadingUsers, analytics, users, usersPagination,
    userSearch, setUserSearch, userStatus, setUserStatus, loadUsersPage, sessions, settings,
    reports, linksCount, includeDemoAnalytics, toggleIncludeDemoAnalytics,
    handleToggleRole, handleToggleSuspend, handleDeleteUser,
    handleUpdateUserLocation, handleSaveSettings, handleRevokeSession, handleUpdateReport,
    updateUserSubscriptionInState, reload,
  } = useAdminConsole();

  const currentSettings = settings || DEFAULT_PLATFORM_SETTINGS;
  const pendingReportsCount = reports.filter((r) => r.status === "PENDING").length;
  const financialSlice = activeTab !== "subscriptions" ? ADMIN_FINANCIAL_SLICE_CONFIG[activeTab] : undefined;
  const sliceTitle = financialSlice ? t(`admin.financials.slices.${activeTab}.title`) : undefined;
  const sliceSubtitle = financialSlice ? t(`admin.financials.slices.${activeTab}.subtitle`) : undefined;

  return (
    <div className={`min-h-screen bg-surface text-on-surface flex ${getFontClass(locale)}`} dir={direction}>
      <AdminSidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        usersCount={usersPagination?.totalCount ?? users.length}
        sessionsCount={sessions.length}
        pendingReportsCount={pendingReportsCount}
        linksCount={linksCount}
        isOpenMobile={isMobileOpen}
        onCloseMobile={closeMobile}
        isCollapsed={isCollapsed}
        onToggleCollapse={toggleCollapse}
      />
      <AdminSidebarPullHandle isOpen={isMobileOpen} onOpen={openMobile} />

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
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

        <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-8 space-y-6">
          {activeTab === "analytics" &&
            (analytics ? (
              <AdminAnalyticsTab
                data={analytics}
                includeDemoData={includeDemoAnalytics}
                onToggleIncludeDemoData={toggleIncludeDemoAnalytics}
              />
            ) : (
              <AdminAnalyticsSkeleton isLoading={isLoading} onRetry={reload} />
            ))}

          {activeTab === "users" && (
            <AdminUsersTab
              users={users} onToggleSuspend={handleToggleSuspend} onToggleRole={handleToggleRole}
              onDeleteUser={handleDeleteUser} onUpdateLocation={handleUpdateUserLocation}
              onSubscriptionUpdated={updateUserSubscriptionInState}
              pagination={usersPagination} isLoadingPage={isLoadingUsers} onPageChange={loadUsersPage}
              searchQuery={userSearch} onSearchChange={setUserSearch} statusFilter={userStatus} onStatusFilterChange={setUserStatus}
            />
          )}

          {activeTab === "sessions" && (
            <AdminSessionsTab sessions={sessions} onRevokeSession={handleRevokeSession} isLoading={isLoading} />
          )}

          {activeTab === "subscriptions" && (
            <AdminSubscriptionsContainer
              initialSubTab="plans"
              title={t("admin.financials.slices.subscriptions.title")}
              subtitle={t("admin.financials.slices.subscriptions.subtitle")}
            />
          )}

          {financialSlice && (
            <AdminFinancialsContainer
              key={financialSlice.subTab} initialSubTab={financialSlice.subTab}
              hideSubNav={true} hideOverviewStats={true} sliceOnly={true} icon={financialSlice.icon}
              title={sliceTitle ?? financialSlice.title} subtitle={sliceSubtitle ?? financialSlice.subtitle}
            />
          )}

          {activeTab === "bookings" && <AdminBookingsTab />}
          {activeTab === "nfc_orders" && <AdminNfcOrdersTab />}
          {activeTab === "links" && <AdminLinksContainer />}
          {activeTab === "settings" && <AdminSettingsTab settings={currentSettings} onUpdateSettings={handleSaveSettings} />}
          {activeTab === "auth_providers" && <AdminAuthProvidersTab />}
          {activeTab === "notifications" && <AdminNotificationsTab />}
          {activeTab === "newsletter" && <AdminNewsletterTab />}
          {activeTab === "reports" && <AdminReportsTab reports={reports} onUpdateStatus={handleUpdateReport} />}
        </main>
      </div>
    </div>
  );
}
