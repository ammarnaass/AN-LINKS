"use client";

import React from "react";
import { hexToRgba } from "../../utils/appearance-styles.resolver";
import { PhoneProfileHeader } from "./PhoneProfileHeader";
import type { PhoneScreenContentProps } from "./phone-screen.types";
import type { PhoneScreenModel } from "./phone-screen-model";

interface PhoneScreenProfileHeaderProps {
  props: PhoneScreenContentProps;
  model: PhoneScreenModel;
}

export function PhoneScreenProfileHeader({ props, model }: PhoneScreenProfileHeaderProps) {
  const { cfg, computed, frameStyles, initialLetter, styles } = model;

  return (
    <PhoneProfileHeader
      displayName={props.displayName}
      username={props.username}
      bio={cfg.showBio ? props.bio : null}
      avatarUrl={props.avatarUrl}
      location={cfg.showLocation ? props.location : null}
      initialLetter={initialLetter}
      frameClass={frameStyles.containerClass}
      frameStyle={{
        ...frameStyles.containerStyle,
        width: `${Math.round(cfg.avatarSize * 0.72)}px`,
        height: `${Math.round(cfg.avatarSize * 0.72)}px`,
        ...(cfg.avatarGlow ? { boxShadow: `0 0 22px ${hexToRgba(props.accentColor || "#4edea3", 45)}` } : {}),
      }}
      avatarShadowClass={computed.avatarShadowClass}
      badgeEnabled={props.badgeEnabled}
      badgeShape={props.badgeShape}
      badgeSize={props.badgeSize}
      badgeColor={props.badgeColor}
      badgeIcon={props.badgeIcon}
      accentColor={props.accentColor}
      textPrimaryClass={styles.textPrimaryClass}
      textSecondaryClass={styles.textSecondaryClass}
      displayNameStyle={computed.displayNameStyle}
      bioStyle={computed.bioStyle}
      bioLineHeightClass={computed.bioLineHeightClass}
      headerContainerAlignClass={computed.headerContainerAlignClass}
      headerTextAlignClass={computed.headerTextAlignClass}
      showShareQr={cfg.showShareQr}
      showLinksCount={cfg.showLinksCount}
      linksCount={model.activeLinks.length}
      onFocus={() => props.onFocusSection?.("identity")}
    />
  );
}
