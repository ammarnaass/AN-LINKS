"use client";

import React from "react";
import Link from "next/link";
import {
  Link2,
  Palette,
  BarChart3,
  Settings,
  Shield,
  Globe,
  ExternalLink,
  Nfc,
  Mail,
  Calendar,
  ShoppingBag,
  Users,
  UserCheck,
  Briefcase,
  PackageCheck,
  LucideIcon,
} from "lucide-react";
import { useTranslation } from "@/shared/i18n";

export interface DashboardNavItem {
  href: string;
  label: string;
  labelKey: string;
  icon: LucideIcon;
  exact?: boolean;
}

export const DASHBOARD_NAV_ITEMS: DashboardNavItem[] = [
  { href: "/dashboard", label: "الروابط", labelKey: "dashboard.navLinks", icon: Link2, exact: true },
  { href: "/dashboard/orders", label: "المتجر والطلبات", labelKey: "dashboard.navOrders", icon: ShoppingBag },
  { href: "/dashboard/crm", label: "العملاء (CRM)", labelKey: "dashboard.navCrm", icon: UserCheck },
  { href: "/dashboard/bookings", label: "حجز المواعيد", labelKey: "dashboard.navBookings", icon: Calendar },
  { href: "/dashboard/affiliate", label: "التسويق بالعمولة", labelKey: "dashboard.navAffiliate", icon: Users },
  { href: "/dashboard/newsletter", label: "النشرة البريدية", labelKey: "dashboard.navNewsletter", icon: Mail },
  { href: "/dashboard/appearance", label: "المظهر", labelKey: "dashboard.navAppearance", icon: Palette },
  { href: "/dashboard/nfc-card", label: "بطاقة NFC", labelKey: "dashboard.navNfcCard", icon: Nfc },
  { href: "/dashboard/analytics", label: "التحليلات", labelKey: "dashboard.navAnalytics", icon: BarChart3 },
  { href: "/dashboard/settings", label: "الإعدادات", labelKey: "dashboard.navSettings", icon: Settings },
];

export function resolveDashboardPageTitle(
  pathname: string,
  t?: (key: string) => string
): string {
  const match =
    DASHBOARD_NAV_ITEMS.find((item) =>
      item.exact ? pathname === item.href : pathname.startsWith(item.href)
    ) || DASHBOARD_NAV_ITEMS[0];
  return t ? t(match.labelKey) : match.label;
}

export interface DashboardSidebarNavProps {
  currentPath: string;
  isCollapsedView: boolean;
  onCloseMobile?: () => void;
  isAdmin?: boolean;
  username?: string;
}

export function DashboardSidebarNav({
  currentPath,
  isCollapsedView,
  onCloseMobile,
  isAdmin = false,
  username,
}: DashboardSidebarNavProps) {
  const { t } = useTranslation();

  const getLinkClass = (active: boolean) =>
    `flex items-center rounded-xl text-xs font-medium transition-all ${
      isCollapsedView ? "w-12 h-10 mx-auto justify-center px-0" : "gap-2.5 px-3 py-2.5"
    } ${
      active
        ? "bg-primary-container text-on-primary-container shadow-sm font-bold"
        : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
    }`;

  return (
    <>
      <nav aria-label={t("dashboard.sidebarNavLabel")} className="flex-1 overflow-y-auto p-3 space-y-1.5">
        {!isCollapsedView && (
          <div className="px-3 py-1.5 text-[10px] font-bold text-outline uppercase tracking-wider">
            {t("dashboard.manageMyPage")}
          </div>
        )}
        {DASHBOARD_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.exact
            ? currentPath === item.href
            : currentPath.startsWith(item.href);
          const itemLabel = t(item.labelKey);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              title={itemLabel}
              aria-label={itemLabel}
              aria-current={isActive ? "page" : undefined}
              className={getLinkClass(isActive)}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!isCollapsedView && <span>{itemLabel}</span>}
            </Link>
          );
        })}
      </nav>

      <div className={`${isCollapsedView ? "p-2" : "p-3"} border-t border-outline-variant/15 space-y-1`}>
        {!isCollapsedView && (
          <div className="px-3 py-1 text-[10px] font-bold text-outline uppercase tracking-wider">
            {t("dashboard.quickLinks")}
          </div>
        )}
        {username && (
          <>
            <Link
              href={`/${username}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onCloseMobile}
              title={t("dashboard.previewMyPageTitle")}
              aria-label={t("dashboard.previewMyPageTitle")}
              className={getLinkClass(false)}
            >
              <ExternalLink className="w-4 h-4 shrink-0 text-primary" />
              {!isCollapsedView && <span>{t("dashboard.previewMyPage")}</span>}
            </Link>
            <Link
              href={`/${username}/media-kit`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onCloseMobile}
              title={t("dashboard.mediaKitTitle")}
              aria-label={t("dashboard.mediaKitTitle")}
              className={getLinkClass(false)}
            >
              <Briefcase className="w-4 h-4 shrink-0 text-emerald-400" />
              {!isCollapsedView && <span>{t("dashboard.mediaKit")}</span>}
            </Link>
          </>
        )}
        <Link
          href="/library"
          onClick={onCloseMobile}
          title={t("dashboard.libraryTitle")}
          aria-label={t("dashboard.library")}
          className={getLinkClass(false)}
        >
          <PackageCheck className="w-4 h-4 shrink-0 text-primary" />
          {!isCollapsedView && <span>{t("dashboard.library")}</span>}
        </Link>
        {isAdmin && (
          <Link
            href="/admin"
            onClick={onCloseMobile}
            title={t("dashboard.adminDashboard")}
            aria-label={t("dashboard.adminDashboard")}
            className={getLinkClass(false)}
          >
            <Shield className="w-4 h-4 shrink-0 text-amber-400" />
            {!isCollapsedView && <span>{t("dashboard.adminDashboard")}</span>}
          </Link>
        )}
        <Link
          href="/"
          onClick={onCloseMobile}
          title={t("dashboard.mainSite")}
          aria-label={t("dashboard.mainSite")}
          className={getLinkClass(false)}
        >
          <Globe className="w-4 h-4 shrink-0 text-secondary" />
          {!isCollapsedView && <span>{t("dashboard.mainSite")}</span>}
        </Link>
      </div>
    </>
  );
}
