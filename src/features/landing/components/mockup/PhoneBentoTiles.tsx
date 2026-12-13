"use client";

import React from "react";
import Image from "next/image";
import { useTranslation } from "@/shared/i18n";
import { getLandingContent } from "../../constants/i18n";

export function PhoneBentoTiles() {
  const { locale, direction } = useTranslation();
  const content = getLandingContent(locale).phoneMockup;
  const arrowIcon = direction === "rtl" ? "arrow_back" : "arrow_forward";

  return (
    <div className="w-full flex flex-col gap-3">
      <div className="w-full bg-surface-container-low rounded-xl p-3 flex flex-col gap-2 hover:bg-surface-container transition-colors cursor-pointer">
        <div className="relative w-full h-28 rounded-lg overflow-hidden bg-surface-container-high">
          <Image
            unoptimized
            width={320}
            height={112}
            className="w-full h-full object-cover"
            alt="Studio content"
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuAiHQG-5svtX-byGr_5cfpU0mSLy0pofVz155SvSQQH1UwfxOH314vLEALfTETuPcpFpVborvY04-gRQQ5j0UOWNybAKJm6nI4sMsXlKFvWuYNZAf3HzfMxMFFC--yeAENJu8o-r3sUcTxmvgr-VQz4gtN7NDci5-hRrqOjyquNEayOUDOWhju3b6VME6vbBRITTVzHkNhLqHCidvKyWx33-wgjG-43Bn8EAopprhsv"
          />
          <div className="absolute inset-0 bg-surface-container-lowest/40 flex items-center justify-center">
            <div className="w-10 h-10 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shadow-lg">
              <span className="material-symbols-outlined text-[22px]">play_arrow</span>
            </div>
          </div>
          <div className="absolute bottom-2 end-2 px-2 py-0.5 rounded bg-surface-container-lowest/80 text-[10px] font-mono text-primary font-bold">
            {content.videoBadge}
          </div>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-on-surface truncate">{content.videoTitle}</span>
          <span className="material-symbols-outlined text-[18px] text-outline">{arrowIcon}</span>
        </div>
      </div>

      <div className="w-full bg-surface-container-low rounded-xl p-3 flex items-center justify-between hover:bg-surface-container transition-colors cursor-pointer shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-secondary-container/40 text-secondary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">menu_book</span>
          </div>
          <div className="flex flex-col text-start">
            <span className="text-xs font-bold text-on-surface">{content.productTitle}</span>
            <span className="text-[10px] text-on-surface-variant">{content.productDesc}</span>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-md bg-secondary-container/50 text-secondary-fixed text-xs font-bold">
          {content.productPrice}
        </span>
      </div>

      <div className="w-full bg-surface-container-low rounded-xl p-3 flex items-center justify-between hover:bg-surface-container transition-colors cursor-pointer">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-tertiary-container/30 text-tertiary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">graphic_eq</span>
          </div>
          <div className="flex flex-col text-start">
            <span className="text-xs font-bold text-on-surface">{content.podcastTitle}</span>
            <span className="text-[10px] text-outline">{content.podcastDesc}</span>
          </div>
        </div>
        <span className="material-symbols-outlined text-outline text-[18px]">headphones</span>
      </div>

      <div className="w-full bg-surface-container-high/60 rounded-xl p-3 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-on-surface">{content.newsletterTitle}</span>
          <span className="material-symbols-outlined text-primary text-[16px]">mail</span>
        </div>
        <div className="flex items-center gap-1.5">
          <input className="w-full bg-surface-container-lowest px-2.5 py-1.5 rounded-md text-[12px] text-on-surface placeholder:text-outline focus:outline-none" placeholder={content.newsletterPlaceholder} type="email" />
          <button className="bg-primary-container text-on-primary-container px-3 py-1.5 rounded-md text-[12px] font-bold" type="button">{content.newsletterButton}</button>
        </div>
      </div>
    </div>
  );
}
