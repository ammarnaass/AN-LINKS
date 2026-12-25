"use client";

import React from "react";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { ADMIN_FINANCIAL_SLICE_CONFIG } from "../constants/admin-financial-slices";
import { DEFAULT_PLATFORM_SETTINGS } from "@/shared/constants/platform-defaults";
import { useAdminConsole } from "../hooks/useAdminConsole";
import { useAdminSidebar } from "../hooks/useAdminSidebar";
import { AdminSidebar } from "./AdminSidebar";
import { AdminSidebarPullHandle } from "./AdminSidebarPullHandle";
import { AdminShellHeader } from "./AdminShellHeader";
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
        <AdminShellHeader
          activeTab={activeTab}
          isCollapsed={isCollapsed}
          toggleCollapse={toggleCollapse}
          openMobile={openMobile}
          isLoading={isLoading}
          reload={reload}
        />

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
