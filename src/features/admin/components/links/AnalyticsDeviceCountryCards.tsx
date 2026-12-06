"use client";

import React from "react";
import { AppCard } from "@/shared/ui";
import { getFontClass, toIntlLocale, useTranslation } from "@/shared/i18n";
import { Smartphone, Laptop, Tablet, HelpCircle, Globe } from "lucide-react";

const DEVICE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  MOBILE: Smartphone,
  DESKTOP: Laptop,
  TABLET: Tablet,
  UNKNOWN: HelpCircle,
};

export interface AnalyticsDeviceCountryCardsProps {
  deviceBreakdown: Array<{ device: string; count: number; percentage: number }>;
  countryBreakdown: Array<{ country: string; count: number; percentage: number }>;
}

export function AnalyticsDeviceCountryCards({
  deviceBreakdown,
  countryBreakdown,
}: AnalyticsDeviceCountryCardsProps) {
  const { t, locale, direction } = useTranslation();
  const intlLocale = toIntlLocale(locale);

  return (
    <div className={`grid grid-cols-1 lg:grid-cols-2 gap-6 ${getFontClass(locale)}`} dir={direction}>
      <AppCard className="space-y-4">
        <h3 className="text-xs sm:text-sm font-bold text-on-surface flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-secondary" />
          <span>{t("admin.links.anDeviceDist")}</span>
        </h3>
        {deviceBreakdown.length === 0 ? (
          <p className="text-xs text-on-surface-variant py-4">{t("admin.links.anNoDevices")}</p>
        ) : (
          <div className="space-y-3">
            {deviceBreakdown.map((dev) => {
              const Icon = DEVICE_ICONS[dev.device] || DEVICE_ICONS.UNKNOWN;
              const devKey = dev.device in DEVICE_ICONS ? dev.device : "UNKNOWN";
              const label = t(`admin.links.devices.${devKey}`);
              return (
                <div key={dev.device} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 text-on-surface">
                      <Icon className="w-4 h-4 text-on-surface-variant" />
                      <span className="font-semibold">{label}</span>
                    </div>
                    <span className="font-mono font-bold text-on-surface">
                      {dev.count.toLocaleString(intlLocale)} ({dev.percentage}%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                    <div className="h-full rounded-full bg-secondary transition-all duration-500" style={{ width: `${dev.percentage}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </AppCard>

      <AppCard className="space-y-4">
        <h3 className="text-xs sm:text-sm font-bold text-on-surface flex items-center gap-2">
          <Globe className="w-4 h-4 text-primary" />
          <span>{t("admin.links.anCountryDist")}</span>
        </h3>
        {countryBreakdown.length === 0 ? (
          <p className="text-xs text-on-surface-variant py-4">{t("admin.links.anNoCountries")}</p>
        ) : (
          <div className="space-y-3">
            {countryBreakdown.map((c) => (
              <div key={c.country} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-bold text-on-surface uppercase">
                    {c.country === "UNKNOWN" ? t("admin.links.anUnknownCountry") : c.country}
                  </span>
                  <span className="font-mono font-bold text-on-surface">
                    {c.count.toLocaleString(intlLocale)} ({c.percentage}%)
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                  <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${c.percentage}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </AppCard>
    </div>
  );
}
