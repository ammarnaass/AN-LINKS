"use client";

import React, { useState, useEffect } from "react";
import { useTranslation } from "@/shared/i18n";
import { calculateRemainingTime } from "../utils/geo-pricing.utils";
import { CountdownTimeRemaining } from "../types/scarcity.types";

interface FlashSaleCountdownProps {
  endsAt: string;
  label?: string;
  discountPercent?: number;
  className?: string;
}

export function FlashSaleCountdown({
  endsAt,
  label,
  discountPercent,
  className = "",
}: FlashSaleCountdownProps) {
  const { t } = useTranslation();
  const [mounted, setMounted] = useState(false);
  const [time, setTime] = useState<CountdownTimeRemaining>({
    totalSeconds: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    isExpired: false,
  });

  useEffect(() => {
    setMounted(true);
    const update = () => {
      setTime(calculateRemainingTime(endsAt));
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [endsAt]);

  if (!mounted || time.isExpired) {
    return null;
  }

  const pad = (n: number) => String(n).padStart(2, "0");
  const resolvedLabel = label || t("portals.scarcity.flashEndsIn");

  return (
    <div
      suppressHydrationWarning
      className={`bg-gradient-to-r from-amber-500/15 via-rose-500/15 to-purple-500/15 border border-amber-500/30 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs md:text-sm ${className}`}
    >
      <div className="flex items-center gap-2">
        <span className="flex h-2 w-2 rounded-full bg-rose-500 animate-ping" />
        <span className="font-medium text-on-surface">{resolvedLabel}</span>
        {discountPercent ? (
          <span className="bg-rose-600 text-white font-bold px-2 py-0.5 rounded-full text-[10px]">
            {t("portals.scarcity.discountBadge", { percent: discountPercent })}
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-1.5 font-mono font-bold text-rose-600" dir="ltr">
        <span className="bg-surface-container-highest/90 text-on-surface px-2 py-1 rounded shadow-sm">
          {pad(time.hours)}
        </span>
        <span>:</span>
        <span className="bg-surface-container-highest/90 text-on-surface px-2 py-1 rounded shadow-sm">
          {pad(time.minutes)}
        </span>
        <span>:</span>
        <span className="bg-surface-container-highest/90 text-on-surface px-2 py-1 rounded shadow-sm">
          {pad(time.seconds)}
        </span>
      </div>
    </div>
  );
}
