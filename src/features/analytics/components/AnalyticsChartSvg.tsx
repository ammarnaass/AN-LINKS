"use client";

import React from "react";

export interface ChartCoord {
  x: number;
  y: number;
  point: { date: string; count: number };
}

/** Build smooth cubic Bezier SVG path through data points. */
export function buildSmoothChartPath(coords: { x: number; y: number }[]): string {
  if (coords.length === 0) return "";
  let d = `M ${coords[0].x} ${coords[0].y}`;
  for (let i = 1; i < coords.length; i++) {
    const prev = coords[i - 1];
    const curr = coords[i];
    const cx = (prev.x + curr.x) / 2;
    d += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
  }
  return d;
}

/** Dual-series neon glow SVG canvas with vertical hover indicator and interactive hit bands. */
export function AnalyticsChartSvg({
  width,
  height,
  chartHeight,
  step,
  viewCoords,
  viewsAreaPath,
  viewsLinePath,
  clicksAreaPath,
  clicksLinePath,
  activeView,
  activeClick,
  onHoverIndex,
}: {
  width: number;
  height: number;
  chartHeight: number;
  step: number;
  viewCoords: ChartCoord[];
  viewsAreaPath: string;
  viewsLinePath: string;
  clicksAreaPath: string;
  clicksLinePath: string;
  activeView?: ChartCoord;
  activeClick?: ChartCoord;
  onHoverIndex: (idx: number) => void;
}) {
  return (
    <svg className="w-full h-full overflow-visible" preserveAspectRatio="none" viewBox={`0 0 ${width} ${height}`}>
      <defs>
        <linearGradient id="emeraldGradient" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#4edea3" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#4edea3" stopOpacity="0.0" />
        </linearGradient>
        <linearGradient id="cyanGradient" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#4cd7f6" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#4cd7f6" stopOpacity="0.0" />
        </linearGradient>
        <filter height="140%" id="neonEmeraldGlow" width="140%" x="-20%" y="-20%">
          <feGaussianBlur result="blur" stdDeviation="3" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
        <filter height="140%" id="neonCyanGlow" width="140%" x="-20%" y="-20%">
          <feGaussianBlur result="blur" stdDeviation="3" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      <line stroke="#262a33" strokeDasharray="4 4" strokeWidth="1" x1="0" x2={width} y1="30" y2="30" />
      <line stroke="#262a33" strokeDasharray="4 4" strokeWidth="1" x1="0" x2={width} y1="90" y2="90" />
      <line stroke="#262a33" strokeDasharray="4 4" strokeWidth="1" x1="0" x2={width} y1="150" y2="150" />
      <line stroke="#262a33" strokeWidth="1" x1="0" x2={width} y1={chartHeight} y2={chartHeight} />

      <path d={clicksAreaPath} fill="url(#cyanGradient)" />
      <path d={clicksLinePath} fill="none" filter="url(#neonCyanGlow)" stroke="#4cd7f6" strokeWidth="3" />
      <path d={viewsAreaPath} fill="url(#emeraldGradient)" />
      <path d={viewsLinePath} fill="none" filter="url(#neonEmeraldGlow)" stroke="#4edea3" strokeWidth="3.5" />

      {activeView && (
        <>
          <line stroke="#4edea3" strokeDasharray="3 3" strokeWidth="1.5" opacity="0.6" x1={activeView.x} x2={activeView.x} y1="30" y2={chartHeight} />
          <circle cx={activeView.x} cy={activeView.y} r="5" fill="#4edea3" className="animate-ping opacity-75" />
          <circle cx={activeView.x} cy={activeView.y} r="4" fill="#0f131c" stroke="#4edea3" strokeWidth="3" />
          {activeClick && <circle cx={activeClick.x} cy={activeClick.y} r="4" fill="#0f131c" stroke="#4cd7f6" strokeWidth="3" />}
        </>
      )}

      {viewCoords.map((coord, idx) => (
        <rect
          key={idx}
          x={Math.max(0, coord.x - step / 2)}
          y={0}
          width={step}
          height={chartHeight}
          fill="transparent"
          className="cursor-pointer"
          onMouseEnter={() => onHoverIndex(idx)}
        />
      ))}
    </svg>
  );
}
