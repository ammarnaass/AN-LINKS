"use client";

import React from "react";
import { hexToRgba, type ComputedAppearanceStyles } from "../../utils/appearance-styles.resolver";
import type { ResolvedThemeStyles } from "../../utils/theme-resolver";

interface PhoneScreenBackdropProps {
  styles: ResolvedThemeStyles;
  computed: ComputedAppearanceStyles;
  backgroundType?: string | null;
  bgSize: string;
}

export function PhoneScreenBackdrop({
  styles,
  computed,
  backgroundType,
  bgSize,
}: PhoneScreenBackdropProps) {
  return (
    <>
      <div
        className={`absolute inset-0 pointer-events-none ${styles.backgroundClass}`}
        style={{
          ...styles.backgroundStyle,
          ...computed.bgFilterStyle,
          ...(backgroundType === "IMAGE" ? { backgroundSize: bgSize } : {}),
        }}
      />
      {computed.bgPatternStyle && <div className="absolute inset-0 pointer-events-none" style={computed.bgPatternStyle} />}
      {computed.overlayStyle && <div className="absolute inset-0 pointer-events-none" style={computed.overlayStyle} />}
      {computed.ambientGlowColor && (
        <div
          className="absolute -top-12 end-2 w-44 h-44 rounded-full blur-[65px] pointer-events-none"
          style={{ backgroundColor: hexToRgba(computed.ambientGlowColor, 26) }}
        />
      )}
    </>
  );
}
