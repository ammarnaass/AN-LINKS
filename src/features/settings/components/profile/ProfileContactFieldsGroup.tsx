"use client";

import React from "react";
import { MapPin } from "lucide-react";
import type { ProfileSettingsInput } from "../../validators/settings.validator";

export function ProfileContactFieldsGroup({
  profile,
  setProfile,
  isEmailChanged,
  hasPassword,
  t,
}: {
  profile: ProfileSettingsInput;
  setProfile: React.Dispatch<React.SetStateAction<ProfileSettingsInput>>;
  isEmailChanged: boolean;
  hasPassword: boolean;
  t: (key: string) => string;
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-on-surface-variant">{t("settings.displayNameLabel")}</label>
        <input
          type="text"
          value={profile.displayName}
          onChange={(e) => setProfile({ ...profile, displayName: e.target.value })}
          className="w-full bg-surface-container px-3.5 py-2.5 rounded-xl border border-outline-variant/30 text-on-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
          required
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-on-surface-variant">{t("settings.usernameLabel")}</label>
        <input
          type="text"
          value={profile.username}
          onChange={(e) => setProfile({ ...profile, username: e.target.value })}
          className="w-full bg-surface-container px-3.5 py-2.5 rounded-xl border border-outline-variant/30 text-on-surface text-sm font-mono text-start focus:outline-none focus:ring-2 focus:ring-primary/40"
          dir="ltr"
          required
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-on-surface-variant">{t("settings.emailLabel")}</label>
        <input
          type="email"
          value={profile.email}
          onChange={(e) => setProfile({ ...profile, email: e.target.value })}
          className="w-full bg-surface-container px-3.5 py-2.5 rounded-xl border border-outline-variant/30 text-on-surface text-sm text-start focus:outline-none focus:ring-2 focus:ring-primary/40"
          dir="ltr"
          required
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-on-surface-variant">{t("settings.phoneLabel")}</label>
        <input
          type="tel"
          value={profile.phone || ""}
          onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
          placeholder="+966 5X XXX XXXX"
          className="w-full bg-surface-container px-3.5 py-2.5 rounded-xl border border-outline-variant/30 text-on-surface text-sm text-start focus:outline-none focus:ring-2 focus:ring-primary/40"
          dir="ltr"
        />
      </div>

      {isEmailChanged && hasPassword && (
        <div className="space-y-1.5 md:col-span-2">
          <label className="text-xs font-medium text-amber-400">{t("settings.emailStepUpPasswordLabel")}</label>
          <input
            type="password"
            required
            value={profile.currentPassword || ""}
            onChange={(e) => setProfile({ ...profile, currentPassword: e.target.value })}
            placeholder={t("settings.emailStepUpPasswordPlaceholder")}
            className="w-full bg-surface-container px-3.5 py-2.5 rounded-xl border border-amber-500/40 text-on-surface text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40"
          />
        </div>
      )}

      <div className="space-y-1.5 md:col-span-2">
        <label className="text-xs font-medium text-on-surface-variant flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-primary" />
          <span>{t("settings.locationLabel")}</span>
        </label>
        <input
          type="text"
          value={profile.location || ""}
          onChange={(e) => setProfile({ ...profile, location: e.target.value })}
          placeholder={t("settings.locationPlaceholder")}
          className="w-full bg-surface-container px-3.5 py-2.5 rounded-xl border border-outline-variant/30 text-on-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
      </div>
    </div>
  );
}
