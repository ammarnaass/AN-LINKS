"use client";

import React from "react";
import Image from "next/image";
import { useTranslation } from "@/shared/i18n";
import { getLandingContent } from "../constants/i18n";
import { FloatingAnalyticsCard } from "./mockup/FloatingAnalyticsCard";
import { FloatingHealthCard } from "./mockup/FloatingHealthCard";
import { FloatingSaleCard } from "./mockup/FloatingSaleCard";
import { PhoneBentoTiles } from "./mockup/PhoneBentoTiles";

export function PhoneMockup() {
  const { locale } = useTranslation();
  const content = getLandingContent(locale).phoneMockup;

  return (
    <div className="relative w-full max-w-4xl mx-auto flex items-center justify-center">
      <FloatingAnalyticsCard />
      <FloatingHealthCard />
      <FloatingSaleCard />

      <div className="relative w-[340px] sm:w-[375px] rounded-[44px] bg-surface-container-highest p-3 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9)] border border-outline-variant/25">
        <div className="absolute top-6 inset-x-0 mx-auto w-28 h-4 bg-surface-container-lowest rounded-full z-30 flex items-center justify-center gap-2">
          <div className="w-2 h-2 rounded-full bg-surface-variant" />
          <div className="w-8 h-1 rounded-full bg-surface-variant" />
        </div>

        <div className="w-full bg-surface-container-lowest rounded-[36px] overflow-hidden p-5 pt-12 flex flex-col items-center">
          <div className="relative mb-3">
            <div className="w-20 h-20 rounded-full p-1 bg-gradient-to-tr from-primary-container via-tertiary-container to-secondary-container shadow-md">
              <Image
                unoptimized
                width={80}
                height={80}
                className="w-full h-full rounded-full object-cover"
                alt={content.creatorName}
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuBtCG1l8MU-TPAQrrs-GnIqgHe1fT59n-QyRn_tJngVy1VGTaGPHCFTyDM4lxxo3RY6_PHzL2lTNP0YnCgOgIYYDe9AUnxO17nl4M9EmqUHKpy3Iz9Oiubce8kfv2Yvf3c7nArj_M_wjENrNH2cBPWC1HZpp_zWn9sQk_yC_CYtusrDwFLQW8wRN18rjuuUZfcecQRUGAYZ8PoElkIx6bHGaYo6Z8LsXVHskw1Lostl"
              />
            </div>
            <div className="absolute -bottom-1 -end-1 w-6 h-6 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center">
              <span className="material-symbols-outlined text-[14px]">check</span>
            </div>
          </div>

          <h3 className="text-base font-bold text-on-surface text-center">{content.creatorName}</h3>
          <p className="text-xs text-on-surface-variant text-center max-w-[260px] mt-1 mb-4 leading-relaxed">
            {content.creatorBio}
          </p>

          <div className="flex items-center gap-2 mb-5">
            {["play_circle", "chat", "podcasts", "mail"].map((icon) => (
              <span key={icon} className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-on-surface-variant hover:text-primary transition-colors cursor-pointer">
                <span className="material-symbols-outlined text-[18px]">{icon}</span>
              </span>
            ))}
          </div>

          <PhoneBentoTiles />

          <div dir="ltr" className="mt-6 flex items-center gap-1 opacity-60">
            <span className="text-[11px] text-outline">Powered by</span>
            <span className="text-[11px] text-primary font-bold">AN LINKS</span>
          </div>
        </div>
      </div>
    </div>
  );
}
