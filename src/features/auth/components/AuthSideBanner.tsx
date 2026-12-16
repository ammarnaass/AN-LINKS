"use client";

import React from "react";
import { ShieldCheck, Link2, QrCode, Store, Wifi, Lock, Globe } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { BrandLogo } from "@/shared/ui";

/** Modern AN LINKS brand & capability showcase panel for authentication routes. */
export function AuthSideBanner() {
  const { t } = useTranslation();

  const capabilities = [
    {
      icon: Link2,
      label: t("auth.sideBannerLink1"),
      accentClass: "bg-primary/15 text-primary border-primary/25",
    },
    {
      icon: QrCode,
      label: t("auth.sideBannerLink2"),
      accentClass: "bg-emerald-500/15 text-emerald-500 border-emerald-500/25",
    },
    {
      icon: Store,
      label: t("auth.sideBannerLink3"),
      accentClass: "bg-secondary/15 text-secondary border-secondary/25",
    },
  ];

  return (
    <div className="hidden lg:flex flex-col justify-between p-8 xl:p-10 bg-gradient-to-br from-surface-container-high/95 via-surface-container to-surface-container-low rounded-[36px] border border-outline-variant/25 relative overflow-hidden shadow-2xl">
      <div className="absolute -top-24 -end-24 w-80 h-80 bg-primary/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -start-24 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Brand Identity Header */}
      <div className="relative z-10 flex items-center justify-between gap-4">
        <BrandLogo variant="full" size="lg" href={null} />
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-semibold border border-primary/20">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>{t("auth.sideBannerCreators")}</span>
        </div>
      </div>

      {/* Signature Smart Brand Card */}
      <div className="relative z-10 my-7 p-6 rounded-3xl bg-surface-container-lowest/90 border border-outline-variant/25 shadow-2xl backdrop-blur-md space-y-5">
        <div className="p-5 rounded-2xl bg-gradient-to-br from-[#0b131e] via-[#0f1c2b] to-[#081018] border border-emerald-400/20 text-white relative overflow-hidden shadow-lg">
          <div className="absolute -top-12 -end-12 w-36 h-36 bg-emerald-400/15 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 flex items-center justify-between gap-3">
            <BrandLogo variant="icon" size="sm" href={null} />
            <div className="flex items-center gap-2 text-emerald-300/80 text-[11px] font-mono" dir="ltr">
              <Globe className="w-3.5 h-3.5" />
              <span>anlinks.dev</span>
              <Wifi className="w-4 h-4 rotate-90 text-emerald-400 ms-1" />
            </div>
          </div>

          <div className="relative z-10 mt-5 space-y-1.5">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-400/15 text-emerald-300 border border-emerald-400/25">
              {t("auth.sideBannerTag")}
            </span>
            <h3 className="text-lg font-black text-white leading-snug">
              {t("auth.sideBannerName")}
            </h3>
            <p className="text-xs text-slate-300/90 leading-relaxed">
              {t("auth.sideBannerBio")}
            </p>
          </div>
        </div>

        {/* Real Platform Capabilities */}
        <div className="space-y-2.5">
          {capabilities.map(({ icon: Icon, label, accentClass }) => (
            <div
              key={label}
              className="p-3 rounded-xl bg-surface-container-high/55 border border-outline-variant/20 flex items-center gap-3 text-xs"
            >
              <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${accentClass}`}>
                <Icon className="w-4 h-4" />
              </div>
              <span className="font-semibold text-on-surface">{label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Security & Brand Footer */}
      <div className="relative z-10 pt-4 border-t border-outline-variant/20 flex items-start justify-between gap-3 text-xs text-on-surface-variant">
        <div className="flex items-center gap-2 font-medium text-on-surface/90">
          <Lock className="w-3.5 h-3.5 text-primary shrink-0" />
          <span>{t("auth.sideBannerQuote")}</span>
        </div>
        <span className="text-[11px] font-mono text-outline shrink-0 hidden xl:inline" dir="ltr">
          {t("auth.sideBannerRating")}
        </span>
      </div>
    </div>
  );
}
