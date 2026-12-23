"use client";

import React from "react";
import Link from "next/link";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { ProfileData } from "../types/appearance.types";
import { ThemeConfig } from "../constants/themes";
import { AdvancedColorPicker } from "./AdvancedColorPicker";
import { AvatarUploadField } from "./AvatarUploadField";
import { AvatarFrameControls } from "./profile/AvatarFrameControls";
import { InlineIdentityFields } from "./profile/InlineIdentityFields";
import { ProfileBadgeControls } from "./profile/ProfileBadgeControls";

interface ProfileEditorCardProps {
  profile: ProfileData;
  currentTheme: ThemeConfig;
  onChange: (field: keyof ProfileData, value: string | boolean | null) => void;
}

export function ProfileEditorCard({ profile, currentTheme, onChange }: ProfileEditorCardProps) {
  const { t, locale } = useTranslation();
  const activeAccent = profile.accentColor || currentTheme.accentColor;

  return (
    <section className={`bg-surface-container-low rounded-2xl p-6 shadow-xl border border-outline-variant/30 space-y-5 ${getFontClass(locale)}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-surface-container-highest/60">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-[20px]">badge</span>
          </span>
          <div>
            <h3 className="font-bold text-on-surface text-base">{t("appearance.inlineIdentity.title")}</h3>
            <p className="text-xs text-on-surface-variant">{t("appearance.inlineIdentity.subtitle")}</p>
          </div>
        </div>
        <Link
          href="/dashboard/settings?tab=profile"
          className="px-3 py-1.5 rounded-xl bg-surface-container text-primary hover:bg-surface-container-high text-xs font-bold transition shrink-0"
        >
          {t("appearance.inlineIdentity.accountSettingsLink")}
        </Link>
      </div>

      <AvatarUploadField
        avatarUrl={profile.avatarUrl}
        displayName={profile.displayName}
        onAvatarChange={(url) => onChange("avatarUrl", url)}
      />

      <InlineIdentityFields
        displayName={profile.displayName}
        bio={profile.bio}
        location={profile.location}
        onDisplayNameChange={(val) => onChange("displayName", val)}
        onBioChange={(val) => onChange("bio", val)}
        onLocationChange={(val) => onChange("location", val)}
      />

      <div>
        <AdvancedColorPicker
          value={activeAccent}
          onChange={(hex) => onChange("accentColor", hex)}
          label={t("appearance.accentColorLabel")}
        />
      </div>

      <AvatarFrameControls
        shape={profile.avatarFrameShape || "circle"}
        borderWidth={profile.avatarBorderWidth || "2"}
        borderColor={profile.avatarBorderColor}
        accentColor={activeAccent}
        onShapeChange={(s) => onChange("avatarFrameShape", s)}
        onWidthChange={(w) => onChange("avatarBorderWidth", w)}
        onColorChange={(c) => onChange("avatarBorderColor", c)}
      />

      <ProfileBadgeControls
        enabled={profile.badgeEnabled ?? true}
        shape={profile.badgeShape || "circle"}
        size={profile.badgeSize || "md"}
        color={profile.badgeColor}
        icon={profile.badgeIcon || "CheckCircle2"}
        accentColor={activeAccent}
        onToggleEnabled={(en) => onChange("badgeEnabled", en)}
        onShapeChange={(s) => onChange("badgeShape", s)}
        onSizeChange={(sz) => onChange("badgeSize", sz)}
        onColorChange={(c) => onChange("badgeColor", c)}
        onIconChange={(ic) => onChange("badgeIcon", ic)}
      />
    </section>
  );
}
