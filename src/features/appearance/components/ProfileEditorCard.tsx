"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { ProfileData } from "../types/appearance.types";
import { ThemeConfig } from "../constants/themes";
import { AdvancedColorPicker } from "./AdvancedColorPicker";
import { AvatarFrameControls } from "./profile/AvatarFrameControls";
import { ProfileBadgeControls } from "./profile/ProfileBadgeControls";

interface ProfileEditorCardProps {
  profile: ProfileData;
  currentTheme: ThemeConfig;
  onChange: (field: keyof ProfileData, value: string | boolean) => void;
}

export function ProfileEditorCard({ profile, currentTheme, onChange }: ProfileEditorCardProps) {
  const { t, locale } = useTranslation();
  const activeAccent = profile.accentColor || currentTheme.accentColor;
  const initialLetter = (profile.displayName?.trim()?.charAt(0) || "A").toUpperCase();

  return (
    <section className={`bg-surface-container-low rounded-2xl p-6 shadow-xl border border-outline-variant/30 space-y-5 ${getFontClass(locale)}`}>
      <div className="flex items-center justify-between pb-4 border-b border-surface-container-highest/60">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-[20px]">badge</span>
          </span>
          <div>
            <h3 className="font-bold text-on-surface text-base">{t("appearance.identityTitle")}</h3>
            <p className="text-xs text-on-surface-variant">{t("appearance.identitySubtitle")}</p>
          </div>
        </div>
        <Link
          href="/dashboard/settings?tab=profile"
          className="px-3 py-1.5 rounded-xl bg-surface-container text-primary hover:bg-surface-container-high text-xs font-bold transition shrink-0"
        >
          {t("appearance.editInSettings")}
        </Link>
      </div>

      <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-surface-container-lowest/70 border border-outline-variant/25">
        {profile.avatarUrl ? (
          <Image
            unoptimized
            width={48}
            height={48}
            src={profile.avatarUrl}
            alt={profile.displayName}
            className="w-12 h-12 rounded-full object-cover ring-2 ring-primary/30 shrink-0"
          />
        ) : (
          <div className="w-12 h-12 rounded-full bg-primary/15 text-primary ring-2 ring-primary/30 flex items-center justify-center font-bold text-lg shrink-0">
            {initialLetter}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-bold text-sm text-on-surface truncate">
            {profile.displayName || t("appearance.creatorFallback")}
          </p>
          <p className="text-xs text-on-surface-variant line-clamp-2 mt-0.5">
            {profile.bio?.trim() || t("appearance.noBioYet")}
          </p>
        </div>
      </div>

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
