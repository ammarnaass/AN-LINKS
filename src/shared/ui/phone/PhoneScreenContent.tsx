"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { PhoneScreenBackdrop } from "./PhoneScreenBackdrop";
import { PhoneScreenCard } from "./PhoneScreenCard";
import { PhoneSocialsBar } from "./PhoneSocialsBar";
import { PhoneFooterBar } from "./PhoneFooterBar";
import { PhoneAiCopilotPreview } from "./PhoneAiCopilotPreview";
import { applyPhoneScreenDefaults, resolvePhoneScreenModel } from "./phone-screen-model";
import type { PhoneScreenContentProps } from "./phone-screen.types";

export type { PhoneScreenContentProps };

export function PhoneScreenContent(inputProps: PhoneScreenContentProps) {
  const { locale } = useTranslation();
  const props = applyPhoneScreenDefaults(inputProps);
  const model = resolvePhoneScreenModel(props, locale);
  const { styles, computed, cfg, showBranding, showCopilot } = model;

  const socialBar = (
    <PhoneSocialsBar
      socials={props.socials || []}
      socialIconClass={styles.socialIconClass}
      socialStyles={computed.socialStyles}
      onFocus={() => props.onFocusSection?.("sections")}
    />
  );

  return (
    <div
      className={`relative w-full h-full min-h-full flex flex-col items-center justify-between px-3 pt-11 pb-5 select-none overflow-y-auto no-scrollbar ${styles.fontClass}`}
    >
      <PhoneScreenBackdrop
        styles={styles}
        computed={computed}
        backgroundType={props.backgroundType}
        bgSize={cfg.bgSize}
      />

      <PhoneScreenCard props={props} model={model} socialBar={socialBar} />

      <PhoneFooterBar
        showBranding={showBranding}
        showReport={cfg.showFooterReport}
        onFocus={() => props.onFocusSection?.("sections")}
      />

      <PhoneAiCopilotPreview
        visible={showCopilot}
        position={cfg.aiCopilotPosition}
        accentColor={props.accentColor}
        onFocus={() => props.onFocusSection?.("sections")}
      />
    </div>
  );
}
