"use client";

import React from "react";
import { Compass } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

interface UtmClickItem {
  source: string;
  clicks: number;
  percentage: number;
}

export function UtmClicksCard({ items }: { items: UtmClickItem[] }) {
  const { t } = useTranslation();

  return (
    <div className="rounded-2xl bg-surface-container-low p-6 shadow-xl border border-outline-variant/30 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-on-surface text-base flex items-center gap-2">
          <Compass className="w-4 h-4 text-primary" />
          <span>{t("analytics.utmClicksTitle")}</span>
        </h3>
        {items[0] && (
          <span className="text-xs text-primary font-semibold" dir="ltr">
            {t("analytics.utmTop", { source: items[0].source })}
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-on-surface-variant py-2">{t("analytics.noUtmClicks")}</p>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <div key={item.source} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-on-surface" dir="ltr">{item.source}</span>
                <span className="font-bold text-primary">
                  {t("analytics.clicksCount", { count: item.clicks })} ({item.percentage}%)
                </span>
              </div>
              <div className="w-full bg-surface-container-lowest h-2 rounded-full overflow-hidden">
                <div className="bg-primary h-full rounded-full" style={{ width: `${item.percentage}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
