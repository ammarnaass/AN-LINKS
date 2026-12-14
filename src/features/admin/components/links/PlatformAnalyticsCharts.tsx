"use client";

import React from "react";
import { AppCard } from "@/shared/ui";
import { Layers, MousePointerClick } from "lucide-react";
import type { AdminPlatformAnalyticsResponse } from "../../types/admin.types";

export function PlatformAnalyticsCharts({
  platformBreakdown,
  topLinks,
  totalClicks,
  intlLocale,
  t,
}: {
  platformBreakdown: AdminPlatformAnalyticsResponse["platformBreakdown"];
  topLinks: AdminPlatformAnalyticsResponse["topLinks"];
  totalClicks: number;
  intlLocale: string;
  t: (key: string) => string;
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <AppCard className="space-y-4">
        <h3 className="text-xs sm:text-sm font-bold text-on-surface flex items-center gap-2">
          <Layers className="w-4 h-4 text-primary" />
          <span>{t("admin.links.anPlatformDist")}</span>
        </h3>
        {platformBreakdown.length === 0 ? (
          <p className="text-xs text-on-surface-variant py-4">{t("admin.links.anNoPlatformStats")}</p>
        ) : (
          <div className="space-y-3">
            {platformBreakdown.slice(0, 8).map((p) => {
              const percentage = totalClicks > 0 ? Math.round((p.clicks / totalClicks) * 100) : 0;
              return (
                <div key={p.slug} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.brandColor }} />
                      <span className="font-bold text-on-surface">{p.nameAr}</span>
                      <span className="text-[10px] text-on-surface-variant font-mono">
                        ({p.linksCount} {t("admin.links.anLinkSingular")})
                      </span>
                    </div>
                    <span className="font-mono font-bold text-on-surface">
                      {t("admin.links.anClicksSummary").replace("{clicks}", p.clicks.toLocaleString(intlLocale)).replace("{pct}", String(percentage))}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-500" style={{ width: `${percentage}%`, backgroundColor: p.brandColor || "#4EDEA3" }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </AppCard>

      <AppCard className="space-y-4">
        <h3 className="text-xs sm:text-sm font-bold text-on-surface flex items-center gap-2">
          <MousePointerClick className="w-4 h-4 text-emerald-400" />
          <span>{t("admin.links.anTopLinks")}</span>
        </h3>
        {topLinks.length === 0 ? (
          <p className="text-xs text-on-surface-variant py-4">{t("admin.links.anNoClicks")}</p>
        ) : (
          <div className="divide-y divide-outline-variant/20">
            {topLinks.slice(0, 6).map((l, index) => (
              <div key={l.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-5 h-5 rounded-md bg-surface-container-high font-mono font-bold flex items-center justify-center text-[10px] text-on-surface-variant shrink-0">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-on-surface truncate" title={l.title}>{l.title}</p>
                    <span className="text-[11px] text-on-surface-variant font-mono" dir="ltr">@{l.username}</span>
                  </div>
                </div>
                <span className="font-mono font-bold text-primary shrink-0">
                  {t("admin.links.anClickUnit").replace("{count}", l.clicksCount.toLocaleString(intlLocale))}
                </span>
              </div>
            ))}
          </div>
        )}
      </AppCard>
    </div>
  );
}
