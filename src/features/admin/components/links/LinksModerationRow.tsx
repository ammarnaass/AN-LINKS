"use client";

import React from "react";
import { AdminLinkItem } from "../../types/admin.types";
import { AppBadge, SocialIcons } from "@/shared/ui";
import { Pin, Archive, Power, ExternalLink } from "lucide-react";

interface LinksModerationRowProps {
  link: AdminLinkItem;
  locale: string;
  intlLocale: string;
  actionLoadingId: string | null;
  t: (key: string) => string;
  onUpdateLink: (id: string, patch: { isActive?: boolean; isPinned?: boolean; isArchived?: boolean }) => void;
}

export function LinksModerationRow({
  link,
  locale,
  intlLocale,
  actionLoadingId,
  t,
  onUpdateLink,
}: LinksModerationRowProps) {
  return (
    <tr className="hover:bg-surface-container/30 transition-colors">
      <td className="py-3 px-4 max-w-[240px]">
        <div className="flex flex-col">
          <span className="font-bold text-on-surface truncate" title={link.title}>{link.title}</span>
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] text-primary hover:underline flex items-center gap-1 font-mono truncate"
            dir="ltr"
            title={link.url}
          >
            <span className="truncate">{link.url}</span>
            <ExternalLink className="w-2.5 h-2.5 shrink-0" />
          </a>
        </div>
      </td>
      <td className="py-3 px-4">
        <div className="flex flex-col">
          <span className="font-bold text-on-surface">
            {link.user?.name || link.user?.username || t("admin.users.colUser")}
          </span>
          <span className="text-[11px] text-on-surface-variant font-mono" dir="ltr">
            @{link.user?.username || link.user?.email}
          </span>
        </div>
      </td>
      <td className="py-3 px-4">
        {link.platform ? (
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-surface-container-high border border-outline-variant/20">
            <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: link.platform.brandColor }} />
            <SocialIcons network={link.platform.slug} className="w-3 h-3 text-on-surface" />
            <span className="text-[11px] font-semibold">
              {locale === "ar" ? link.platform.nameAr : link.platform.nameEn || link.platform.nameAr}
            </span>
          </div>
        ) : (
          <span className="text-[11px] text-on-surface-variant">{t("admin.links.modCustomLink")}</span>
        )}
      </td>
      <td className="py-3 px-4 font-bold text-on-surface font-mono">
        {link.clicksCount.toLocaleString(intlLocale)}
      </td>
      <td className="py-3 px-4">
        <div className="flex items-center gap-1 flex-wrap">
          {link.isActive ? (
            <AppBadge variant="success" size="sm" dot>{t("admin.links.modLinkActive")}</AppBadge>
          ) : (
            <AppBadge variant="error" size="sm" dot>{t("admin.links.modLinkDisabled")}</AppBadge>
          )}
          {link.isPinned && (
            <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 text-[10px] font-bold">
              {t("admin.links.modLinkPinned")}
            </span>
          )}
          {link.isArchived && (
            <span className="px-1.5 py-0.5 rounded bg-surface-container-highest text-on-surface-variant text-[10px] font-bold">
              {t("admin.links.modLinkArchived")}
            </span>
          )}
        </div>
      </td>
      <td className="py-3 px-4 text-end">
        <div className="flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => onUpdateLink(link.id, { isActive: !link.isActive })}
            disabled={actionLoadingId === link.id}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${link.isActive ? "text-emerald-400 hover:bg-emerald-500/10" : "text-error hover:bg-error/10"}`}
            title={link.isActive ? t("admin.links.modDisableLink") : t("admin.links.modEnableLink")}
          >
            <Power className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onUpdateLink(link.id, { isPinned: !link.isPinned })}
            disabled={actionLoadingId === link.id}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${link.isPinned ? "text-amber-400 hover:bg-amber-500/10" : "text-on-surface-variant hover:bg-surface-container"}`}
            title={link.isPinned ? t("admin.links.modUnpinLink") : t("admin.links.modPinLink")}
          >
            <Pin className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onUpdateLink(link.id, { isArchived: !link.isArchived })}
            disabled={actionLoadingId === link.id}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${link.isArchived ? "text-primary hover:bg-primary/10" : "text-on-surface-variant hover:bg-surface-container"}`}
            title={link.isArchived ? t("admin.links.modUnarchiveLink") : t("admin.links.modArchiveLink")}
          >
            <Archive className="w-4 h-4" />
          </button>
        </div>
      </td>
    </tr>
  );
}
