import React from "react";
import { useTranslation } from "@/shared/i18n";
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
  buttonHeightClass?: string;
  buttonAlignClass?: string;
  onFocus?: () => void;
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
  buttonHeightClass = "",
  buttonAlignClass = "",
  onFocus,
}: PhoneLinksSectionProps) {
  const { t } = useTranslation();

  if (activeLinks.length === 0) {
    return (
      <div
        onClick={onFocus}
        className="w-full text-center py-6 px-4 rounded-xl bg-surface-container-low/60 border border-dashed border-outline-variant/40 my-2 cursor-pointer"
      >
        <p className="text-xs text-on-surface-variant font-medium">
          {t("appearance.phoneNoLinks")}
        </p>
      </div>
    );
  }

  if (layoutMode === "BENTO_2D") {
    return (
      <div onClick={onFocus} className="w-full grid grid-cols-2 auto-rows-[88px] grid-flow-dense gap-2 my-2 cursor-pointer">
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
            baseStyleProps={buttonStyleProps}
          />
        ))}
      </div>
    );
  }

  return (
    <div onClick={onFocus} className="w-full flex flex-col gap-2.5 my-2 cursor-pointer" style={gapStyle}>
      {activeLinks.map((link) => (
        <PhoneInteractiveLink
          key={link.id}
          link={{ ...link, type: link.type || undefined }}
          buttonClass={`${resolvedRadius} ${buttonClass} ${buttonHoverClass} ${buttonHeightClass} ${buttonAlignClass}`.trim()}
          baseStyleProps={buttonStyleProps}
        />
      ))}
    </div>
  );
}
