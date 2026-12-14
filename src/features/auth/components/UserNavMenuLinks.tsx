"use client";

import React from "react";
import Link from "next/link";
import {
  User,
  Shield,
  LayoutDashboard,
  Palette,
  BarChart3,
  Settings,
  ExternalLink,
  Globe,
  Nfc,
} from "lucide-react";

const MENU_NAV_ITEMS = [
  { href: "/dashboard", labelKey: "auth.menuDashboard", Icon: LayoutDashboard },
  { href: "/dashboard/appearance", labelKey: "auth.menuAppearance", Icon: Palette },
  { href: "/dashboard/nfc-card", labelKey: "auth.menuNfcCard", Icon: Nfc },
  { href: "/dashboard/analytics", labelKey: "auth.menuAnalytics", Icon: BarChart3 },
  { href: "/dashboard/settings", labelKey: "dashboard.settings", Icon: Settings },
  { href: "/", labelKey: "auth.menuHome", Icon: Globe },
] as const;

export function UserNavMenuLinks({
  isAdmin,
  username,
  onClose,
  t,
}: {
  isAdmin: boolean;
  username?: string | null;
  onClose: () => void;
  t: (key: string) => string;
}) {
  return (
    <div className="py-2 space-y-1">
      {isAdmin && (
        <Link
          href="/admin"
          onClick={onClose}
          className="flex items-center justify-between p-2.5 rounded-xl bg-error-container/15 hover:bg-error-container/30 text-error font-bold text-xs border border-error/20 transition-all group"
        >
          <div className="flex items-center gap-2.5">
            <Shield className="w-4 h-4 shrink-0" />
            <span>{t("nav.adminPanelFull")}</span>
          </div>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-error/20 text-error font-mono">ADMIN</span>
        </Link>
      )}

      {MENU_NAV_ITEMS.map(({ href, labelKey, Icon }) => (
        <Link
          key={href}
          href={href}
          onClick={onClose}
          className="flex items-center gap-2.5 p-2 rounded-xl text-on-surface hover:bg-surface-container hover:text-primary text-xs font-semibold transition-all"
        >
          <Icon className="w-4 h-4 text-on-surface-variant group-hover:text-primary shrink-0" />
          <span>{t(labelKey)}</span>
        </Link>
      ))}

      {username && (
        <Link
          href={`/${username}`}
          target="_blank"
          onClick={onClose}
          className="flex items-center justify-between p-2 rounded-xl text-on-surface-variant hover:bg-surface-container hover:text-on-surface text-xs font-medium transition-all"
        >
          <div className="flex items-center gap-2.5">
            <User className="w-4 h-4 shrink-0" />
            <span>{t("auth.menuPreviewProfile")}</span>
          </div>
          <ExternalLink className="w-3.5 h-3.5 opacity-60" />
        </Link>
      )}
    </div>
  );
}
