"use client";

import React from "react";
import { CountryItem } from "../types/analytics.types";

interface DeviceItem {
  name: string;
  percentage: number;
  count: number;
}

interface DevicesAndGeoBreakdownProps {
  countries: CountryItem[];
  devices?: DeviceItem[];
}

const DOT_COLORS = ["bg-primary", "bg-secondary", "bg-tertiary", "bg-amber-400"];

export function DevicesAndGeoBreakdown({ countries, devices = [] }: DevicesAndGeoBreakdownProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="p-4 rounded-xl bg-surface-container-low shadow-xl border border-outline-variant/30 flex flex-col justify-between">
        <span className="text-xs font-bold text-on-surface">الأجهزة المستخدمة</span>
        {devices.length === 0 ? (
          <p className="text-[11px] text-on-surface-variant py-4">
            لا توجد بيانات أجهزة مسجلة خلال هذه الفترة بعد.
          </p>
        ) : (
          <div className="my-3 space-y-2">
            {devices.map((d, idx) => (
              <div key={d.name} className="flex items-center justify-between text-xs">
                <span className="text-on-surface-variant flex items-center gap-1">
                  <span className={`w-2 h-2 rounded-full ${DOT_COLORS[idx % DOT_COLORS.length]}`} />
                  {d.name}
                </span>
                <span className="font-bold text-on-surface font-mono">{d.percentage}%</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="p-4 rounded-xl bg-surface-container-low shadow-xl border border-outline-variant/30 flex flex-col justify-between">
        <span className="text-xs font-bold text-on-surface">أعلى الدول زيارة</span>
        {countries.length === 0 ? (
          <p className="text-[11px] text-on-surface-variant py-4">
            لا توجد بيانات جغرافية مسجلة خلال هذه الفترة بعد.
          </p>
        ) : (
          <div className="my-3 space-y-2">
            {countries.map((c) => (
              <div key={c.name} className="flex items-center justify-between text-xs">
                <span className="text-on-surface-variant flex items-center gap-1.5 truncate">
                  <span>{c.flag}</span>
                  <span className="truncate">{c.name}</span>
                </span>
                <span className="font-bold text-primary font-mono">{c.percentage}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
