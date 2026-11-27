"use client";

import React, { useState, useEffect } from "react";
import { calculateRemainingTime } from "../server/geo-pricing.service";
import { CountdownTimeRemaining } from "../types/scarcity.types";

interface FlashSaleCountdownProps {
  endsAt: string;
  label?: string;
  discountPercent?: number;
  className?: string;
}

export function FlashSaleCountdown({
  endsAt,
  label = "ينتهي العرض الخاص خلال:",
  discountPercent,
  className = "",
}: FlashSaleCountdownProps) {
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

  return (
    <div
      suppressHydrationWarning
      className={`bg-gradient-to-r from-amber-500/15 via-rose-500/15 to-purple-500/15 border border-amber-500/30 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs md:text-sm ${className}`}
    >
      <div className="flex items-center gap-2">
        <span className="flex h-2 w-2 rounded-full bg-rose-500 animate-ping" />
        <span className="font-medium text-amber-950 dark:text-amber-100">{label}</span>
        {discountPercent ? (
          <span className="bg-rose-600 text-white font-bold px-2 py-0.5 rounded-full text-[10px]">
            خصم {discountPercent}%
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-1.5 font-mono font-bold text-rose-600 dark:text-rose-400 direction-ltr">
        <span className="bg-white/80 dark:bg-black/50 px-2 py-1 rounded shadow-sm">
          {pad(time.hours)}
        </span>
        <span>:</span>
        <span className="bg-white/80 dark:bg-black/50 px-2 py-1 rounded shadow-sm">
          {pad(time.minutes)}
        </span>
        <span>:</span>
        <span className="bg-white/80 dark:bg-black/50 px-2 py-1 rounded shadow-sm">
          {pad(time.seconds)}
        </span>
      </div>
    </div>
  );
}
