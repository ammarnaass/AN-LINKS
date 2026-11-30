"use client";

import React from "react";
import { TrafficSourceItem } from "../types/analytics.types";

interface TrafficSourcesTableProps {
  sources: TrafficSourceItem[];
}

export function TrafficSourcesTable({ sources }: TrafficSourcesTableProps) {
  const topSource =
    sources.length > 0
      ? sources.reduce((best, item) => (item.percentage > best.percentage ? item : best), sources[0])
      : undefined;

  return (
    <div className="rounded-2xl bg-surface-container-low p-6 shadow-xl border border-outline-variant/30 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-on-surface text-base">مصادر الزيارات الأساسية</h3>
        {topSource && (
          <span className="text-xs text-primary font-semibold">المتصدر: {topSource.name}</span>
        )}
      </div>

      {sources.length === 0 ? (
        <p className="text-xs text-on-surface-variant py-4">
          لا توجد مصادر زيارات مسجلة خلال هذه الفترة بعد.
        </p>
      ) : (
        <div className="space-y-3">
          {sources.map((source) => (
            <div key={source.name} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-on-surface flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${source.color}`} />
                  {source.name}
                </span>
                <span className={`font-bold ${source.text}`}>{source.percentage}%</span>
              </div>
              <div className="w-full bg-surface-container-lowest h-2 rounded-full overflow-hidden">
                <div
                  className={`${source.color} h-full rounded-full`}
                  style={{ width: `${Math.min(100, Math.max(0, source.percentage))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
