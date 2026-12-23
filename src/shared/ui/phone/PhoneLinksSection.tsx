import React from "react";
import { PhoneBentoLinkCard } from "./PhoneBentoLinkCard";
import { PhoneInteractiveLink } from "./PhoneInteractiveLink";
import type { PhoneScreenContentProps } from "./phone-screen.types";

interface PhoneLinksSectionProps {
  activeLinks: NonNullable<PhoneScreenContentProps["links"]>;
  layoutMode?: PhoneScreenContentProps["layoutMode"];
  themeKey?: PhoneScreenContentProps["themeKey"];
  buttonStyle?: PhoneScreenContentProps["buttonStyle"];
  borderRadius?: PhoneScreenContentProps["borderRadius"];
  accentColor?: PhoneScreenContentProps["accentColor"];
  buttonShadow?: PhoneScreenContentProps["buttonShadow"];
  resolvedRadius: string;
  buttonClass: string;
  buttonStyleProps?: React.CSSProperties;
  gapStyle?: React.CSSProperties;
  buttonHoverClass?: string;
}

export function PhoneLinksSection({
  activeLinks,
  layoutMode,
  themeKey,
  buttonStyle,
  borderRadius,
  accentColor,
  buttonShadow,
  resolvedRadius,
  buttonClass,
  buttonStyleProps,
  gapStyle,
  buttonHoverClass = "",
}: PhoneLinksSectionProps) {
  if (activeLinks.length === 0) {
    return (
      <div className="w-full text-center py-6 px-4 rounded-xl bg-surface-container-low/60 border border-dashed border-outline-variant/40 my-2">
        <p className="text-xs text-on-surface-variant font-medium">
          لا توجد روابط منشورة حالياً
        </p>
      </div>
    );
  }

  if (layoutMode === "BENTO_2D") {
    return (
      <div className="w-full grid grid-cols-2 auto-rows-[88px] grid-flow-dense gap-2 my-2">
        {activeLinks.map((link) => (
          <PhoneBentoLinkCard
            key={link.id}
            link={{
              ...link,
              isActive: link.isActive !== false,
              position: link.position ?? 0,
            }}
            themeKey={themeKey || undefined}
            buttonStyle={buttonStyle}
            borderRadius={borderRadius}
            accentColor={accentColor}
            buttonShadow={buttonShadow}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col gap-2.5 my-2" style={gapStyle}>
      {activeLinks.map((link) => (
        <PhoneInteractiveLink
          key={link.id}
          link={{ ...link, type: link.type || undefined }}
          buttonClass={`${resolvedRadius} ${buttonClass} ${buttonHoverClass}`.trim()}
          baseStyleProps={buttonStyleProps}
        />
      ))}
    </div>
  );
}
