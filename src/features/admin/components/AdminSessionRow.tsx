"use client";

import React from "react";
import type { AdminSessionDTO } from "@/features/auth";
import { AppBadge, AppButton } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";
import { Laptop, Smartphone, Tablet, Shield, LogOut } from "lucide-react";

interface AdminSessionRowProps {
  session: AdminSessionDTO;
  intlLocale: string;
  isRevoking: boolean;
  onRevoke: (sessionId: string) => void;
}

export function AdminSessionRow({
  session: s,
  intlLocale,
  isRevoking,
  onRevoke,
}: AdminSessionRowProps) {
  const { t } = useTranslation();

  const getDeviceIcon = (deviceType: string) => {
    if (deviceType === "mobile") return <Smartphone className="w-4 h-4 text-tertiary" />;
    if (deviceType === "tablet") return <Tablet className="w-4 h-4 text-secondary" />;
    return <Laptop className="w-4 h-4 text-primary" />;
  };

  return (
    <tr className="hover:bg-surface-container-high/40 transition-colors">
      <td className="p-4">
        <div className="font-bold text-on-surface">{s.userEmail}</div>
        <div className="text-[11px] text-on-surface-variant font-mono" dir="ltr">@{s.username}</div>
      </td>
      <td className="p-4">
        <AppBadge variant={s.userRole === "ADMIN" ? "primary" : "neutral"} size="sm">
          {s.userRole === "ADMIN" ? (
            <span className="flex items-center gap-1">
              <Shield className="w-3 h-3" /> {t("admin.sessions.roleAdmin")}
            </span>
          ) : (
            t("admin.sessions.roleClient")
          )}
        </AppBadge>
      </td>
      <td className="p-4">
        <div className="flex items-center gap-2">
          {getDeviceIcon(s.deviceType)}
          <span>{s.browser} • {s.os}</span>
        </div>
      </td>
      <td className="p-4 font-mono text-[11px] text-on-surface-variant" dir="ltr">
        {s.ipAddress || "127.0.0.1"}
      </td>
      <td className="p-4 text-on-surface-variant">
        {new Date(s.lastActive).toLocaleTimeString(intlLocale, { hour: "2-digit", minute: "2-digit" })}
      </td>
      <td className="p-4 text-center">
        <AppButton
          variant="ghost"
          size="sm"
          isLoading={isRevoking}
          onClick={() => onRevoke(s.id)}
          className="text-error hover:bg-error-container/20"
        >
          <LogOut className="w-3.5 h-3.5 me-1" />
          <span>{t("admin.sessions.revokeBtn")}</span>
        </AppButton>
      </td>
    </tr>
  );
}
