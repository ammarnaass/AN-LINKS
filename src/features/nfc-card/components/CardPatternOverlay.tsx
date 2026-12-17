"use client";

import React from "react";

interface CardPatternOverlayProps {
  pattern: string;
  accent: string;
  isVertical?: boolean;
  opacity?: number;
}

export function CardPatternOverlay({
  pattern,
  accent,
  isVertical = false,
  opacity = 0.22,
}: CardPatternOverlayProps) {
  const safeOp = Math.max(0, Math.min(1, opacity));
  if (pattern === "none" || safeOp <= 0) return null;

  if (pattern === "grid") {
    return (
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          opacity: safeOp,
          backgroundImage: `linear-gradient(to right, ${accent}77 1px, transparent 1px), linear-gradient(to bottom, ${accent}77 1px, transparent 1px)`,
          backgroundSize: "22px 22px",
        }}
      />
    );
  }

  if (pattern === "waves") {
    return (
      <svg
        className="pointer-events-none absolute inset-0 w-full h-full"
        style={{ opacity: safeOp }}
        viewBox={isVertical ? "0 0 250 400" : "0 0 400 250"}
        preserveAspectRatio="xMidYMax slice"
        aria-hidden="true"
      >
        {isVertical ? (
          <>
            <path d="M0 290 Q70 230 135 285 T250 260 L250 400 L0 400 Z" fill={accent} />
            <path d="M0 335 Q90 290 170 330 T250 310 L250 400 L0 400 Z" fill={accent} opacity="0.6" />
          </>
        ) : (
          <>
            <path d="M0 170 Q110 110 210 165 T400 140 L400 250 L0 250 Z" fill={accent} />
            <path d="M0 205 Q140 155 260 195 T400 180 L400 250 L0 250 Z" fill={accent} opacity="0.6" />
          </>
        )}
      </svg>
    );
  }

  return (
    <div
      className="pointer-events-none absolute -top-16 -start-16 w-48 h-48 rounded-full blur-2xl"
      style={{ backgroundColor: accent, opacity: Math.min(1, safeOp * 1.15) }}
    />
  );
}
