"use client";

import React from "react";
import type { AnalyticsChartGeometry } from "../../utils/analytics-chart.helpers";

export function AnalyticsGrowthChart({ chart }: { chart: AnalyticsChartGeometry }) {
  return (
    <div className="w-full h-44 relative">
      <svg viewBox={`0 0 ${chart.chartWidth} ${chart.chartHeight}`} className="w-full h-full overflow-visible" preserveAspectRatio="none">
        <defs>
          <linearGradient id="adminChartGlow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4edea3" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#4edea3" stopOpacity="0.0" />
          </linearGradient>
        </defs>
        <path d={chart.areaD} fill="url(#adminChartGlow)" />
        <path d={chart.pathD} fill="none" stroke="#4edea3" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {chart.points.map((p, idx) => (
          <circle key={idx} cx={p.x} cy={p.y} r="3" fill="#4edea3" className="hover:r-5 transition-all cursor-pointer" />
        ))}
      </svg>
    </div>
  );
}
