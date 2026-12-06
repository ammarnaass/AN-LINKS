"use client";

import React from "react";
import Link from "next/link";
import { Globe, MonitorSmartphone, Star, CheckCircle2, ArrowRight } from "lucide-react";
import { getFontClass, toIntlLocale, useTranslation } from "@/shared/i18n";
import type { CreatorMediaKitData } from "../services/media-kit.service";
import { MediaKitInquiryForm } from "./MediaKitInquiryForm";

interface MediaKitViewProps {
  kit: CreatorMediaKitData;
}

export function MediaKitView({ kit }: MediaKitViewProps) {
  const { locale, direction, t } = useTranslation();
  const intlLocale = toIntlLocale(locale);

  return (
    <main className={`min-h-screen bg-surface text-on-surface py-10 px-4 sm:px-6 ${getFontClass(locale)}`} dir={direction}>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-surface-container-high border border-outline-variant/30 text-on-surface-variant">
            {t("portals.mediaKit.badge")}
          </span>
          <Link
            href={`/${encodeURIComponent(kit.username)}`}
            className="text-xs font-bold flex items-center gap-1 text-primary hover:underline"
          >
            <span>{t("portals.mediaKit.backToBio")}</span>
            <ArrowRight className="w-3.5 h-3.5 ltr:rotate-180" />
          </Link>
        </div>

        <section className="p-6 sm:p-8 rounded-3xl bg-surface-container-low border border-outline-variant/30 flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <div
            className="w-20 h-20 rounded-2xl flex items-center justify-center text-2xl font-black shrink-0 overflow-hidden border-2"
            style={{ borderColor: kit.accentColor, backgroundColor: `${kit.accentColor}20`, color: kit.accentColor }}
          >
            {kit.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={kit.avatarUrl} alt={kit.displayName} className="w-full h-full object-cover" />
            ) : (
              kit.displayName.charAt(0).toUpperCase()
            )}
          </div>
          <div className="space-y-1.5 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-black">{kit.displayName}</h1>
              {kit.isVerified && <CheckCircle2 className="w-5 h-5" style={{ color: kit.accentColor }} />}
              <span className="text-xs font-mono text-on-surface-variant" dir="ltr">@{kit.username}</span>
            </div>
            {kit.bio && <p className="text-sm text-on-surface-variant">{kit.bio}</p>}
            {kit.location && <p className="text-xs text-outline">{kit.location}</p>}
          </div>
        </section>

        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30">
            <span className="text-[11px] text-on-surface-variant block">{t("portals.mediaKit.totalClicks")}</span>
            <strong className="text-xl font-black font-mono" style={{ color: kit.accentColor }}>
              {kit.stats.totalClicks.toLocaleString(intlLocale)}
            </strong>
          </div>
          <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30">
            <span className="text-[11px] text-on-surface-variant block">{t("portals.mediaKit.activeLinks")}</span>
            <strong className="text-xl font-black font-mono">{kit.stats.activeLinksCount}</strong>
          </div>
          <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30">
            <span className="text-[11px] text-on-surface-variant block">{t("portals.mediaKit.storeProducts")}</span>
            <strong className="text-xl font-black font-mono">{kit.stats.activeProductsCount}</strong>
          </div>
          <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30">
            <span className="text-[11px] text-on-surface-variant block">{t("portals.mediaKit.buyerRating")}</span>
            <strong className="text-xl font-black font-mono flex items-center gap-1">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
              {kit.stats.averageRating ? `${kit.stats.averageRating} (${kit.stats.reviewsCount})` : t("portals.mediaKit.newLabel")}
            </strong>
          </div>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-5 rounded-3xl bg-surface-container-low border border-outline-variant/30 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Globe className="w-4 h-4 text-primary" />
              <span>{t("portals.mediaKit.topCountries")}</span>
            </h3>
            {kit.topCountries.length === 0 ? (
              <p className="text-xs text-on-surface-variant">{t("portals.mediaKit.countriesHint")}</p>
            ) : (
              kit.topCountries.map((c) => (
                <div key={c.country} className="flex items-center justify-between text-xs border-b border-outline-variant/15 pb-1.5">
                  <span className="font-mono font-bold">{c.country}</span>
                  <span className="font-mono text-on-surface-variant">
                    {c.clicks.toLocaleString(intlLocale)} {t("portals.mediaKit.clicksUnit")}
                  </span>
                </div>
              ))
            )}
          </div>

          <div className="p-5 rounded-3xl bg-surface-container-low border border-outline-variant/30 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <MonitorSmartphone className="w-4 h-4 text-primary" />
              <span>{t("portals.mediaKit.topDevices")}</span>
            </h3>
            {kit.topDevices.length === 0 ? (
              <p className="text-xs text-on-surface-variant">{t("portals.mediaKit.devicesHint")}</p>
            ) : (
              kit.topDevices.map((d) => (
                <div key={d.device} className="flex items-center justify-between text-xs border-b border-outline-variant/15 pb-1.5">
                  <span className="font-mono font-bold">{d.device}</span>
                  <span className="font-mono text-on-surface-variant">
                    {d.clicks.toLocaleString(intlLocale)} {t("portals.mediaKit.clicksUnit")}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        <MediaKitInquiryForm username={kit.username} accentColor={kit.accentColor} />
      </div>
    </main>
  );
}
