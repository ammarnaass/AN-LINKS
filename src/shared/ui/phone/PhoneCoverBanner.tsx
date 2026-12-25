"use client";

import React from "react";

interface PhoneCoverBannerProps {
  url: string;
  height: number;
  opacity: number;
  onFocus?: () => void;
}

export function PhoneCoverBanner({ url, height, opacity, onFocus }: PhoneCoverBannerProps) {
  return (
    <div
      onClick={onFocus}
      className="w-[calc(100%+2.5rem)] -mx-5 -mt-5 mb-3 overflow-hidden shrink-0 cursor-pointer"
      style={{ height: `${Math.round(height * 0.65)}px`, opacity: opacity / 100 }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="" className="w-full h-full object-cover" />
    </div>
  );
}
