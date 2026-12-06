"use client";

import React from "react";
import Image from "next/image";
import { CheckCircle2, ArrowLeft, Sparkles, ShoppingBag, Calendar } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

export function AuthSideBanner() {
  const { t } = useTranslation();

  return (
    <div className="hidden lg:flex flex-col justify-between p-8 xl:p-12 bg-gradient-to-br from-surface-container-high/90 via-surface-container to-surface-container-low rounded-[36px] border border-white/5 relative overflow-hidden shadow-2xl">
      {/* Background radial glow */}
      <div className="absolute -top-20 -end-20 w-80 h-80 bg-primary/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-20 -start-20 w-80 h-80 bg-secondary/15 rounded-full blur-3xl pointer-events-none" />

      {/* Top Tag */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold border border-primary/20">
          <Sparkles className="w-3.5 h-3.5" />
          <span>{t("auth.sideBannerTag")}</span>
        </div>
        <span className="text-xs text-on-surface-variant font-mono">{t("auth.sideBannerCreators")}</span>
      </div>

      {/* Creator Showcase Card */}
      <div className="relative z-10 my-8 p-6 rounded-2xl bg-surface-container-lowest/80 border border-white/5 shadow-2xl backdrop-blur-md space-y-5">
        <div className="flex items-center gap-4">
          <div className="relative">
            <Image
              unoptimized
              width={56}
              height={56}
              src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80"
              alt={t("auth.sideBannerName")}
              className="w-14 h-14 rounded-full object-cover ring-2 ring-primary/40 shadow-lg"
            />
            <span className="absolute bottom-0 end-0 w-4 h-4 bg-primary text-on-primary rounded-full flex items-center justify-center shadow">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </span>
          </div>

          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="font-bold text-base text-on-surface">{t("auth.sideBannerName")}</h3>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-bold">
                {t("dashboard.verified")}
              </span>
            </div>
            <p className="text-xs text-primary font-mono" dir="ltr">@sara.design</p>
          </div>
        </div>

        <p className="text-xs text-on-surface-variant leading-relaxed">
          {t("auth.sideBannerBio")}
        </p>

        {/* 2 Simulated Bento Links */}
        <div className="space-y-2 pt-1">
          <div className="p-3 rounded-xl bg-surface-container-high/60 border border-white/5 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center">
                <Calendar className="w-3.5 h-3.5" />
              </div>
              <span className="font-semibold text-on-surface">{t("auth.sideBannerLink1")}</span>
            </div>
            <ArrowLeft className="w-3.5 h-3.5 text-on-surface-variant ltr:rotate-180" />
          </div>

          <div className="p-3 rounded-xl bg-surface-container-high/60 border border-white/5 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-secondary/15 text-secondary flex items-center justify-center">
                <ShoppingBag className="w-3.5 h-3.5" />
              </div>
              <span className="font-semibold text-on-surface">{t("auth.sideBannerLink2")}</span>
            </div>
            <ArrowLeft className="w-3.5 h-3.5 text-on-surface-variant ltr:rotate-180" />
          </div>
        </div>
      </div>

      {/* Bottom Social Proof */}
      <div className="relative z-10 pt-4 border-t border-white/5 text-xs text-on-surface-variant space-y-1">
        <p className="font-semibold text-on-surface">
          {t("auth.sideBannerQuote")}
        </p>
        <span className="text-[11px] text-outline">{t("auth.sideBannerRating")}</span>
      </div>
    </div>
  );
}
