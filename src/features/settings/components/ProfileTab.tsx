"use client";

import React from "react";
import Link from "next/link";
import { ShoppingBag, ArrowLeft } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { useSettingsProfile } from "../hooks/useSettingsProfile";
import { useOptionalPreview } from "@/features/dashboard";
import { AvatarUploadCard } from "./profile/AvatarUploadCard";
import { ProfileFieldsForm } from "./profile/ProfileFieldsForm";
import { MarketingPixelsCard } from "./profile/MarketingPixelsCard";
import { CustomDomainCard } from "./profile/CustomDomainCard";

export function ProfileTab() {
  const { t } = useTranslation();
  const previewCtx = useOptionalPreview();
  const {
    profile,
    setProfile,
    initialEmail,
    hasPassword,
    avatarUrl,
    setAvatarUrl,
    isLoading,
    isSaving,
    statusMessage,
    handleUpdate,
  } = useSettingsProfile();

  const handleSaveAndSync = async (nextProfile: typeof profile) => {
    const ok = await handleUpdate({ ...nextProfile, avatarUrl: nextProfile.avatarUrl ?? avatarUrl });
    if (ok) {
      previewCtx?.updateProfile({
        displayName: nextProfile.displayName,
        bio: nextProfile.bio || "",
        ...(typeof nextProfile.avatarUrl !== "undefined" ? { avatarUrl: nextProfile.avatarUrl } : {}),
      });
    }
  };

  const handleAvatarChange = async (nextAvatarUrl: string | null) => {
    const prevAvatarUrl = avatarUrl;
    const prevProfile = profile;
    setAvatarUrl(nextAvatarUrl);
    const nextProfile = { ...profile, avatarUrl: nextAvatarUrl };
    setProfile(nextProfile);
    const ok = await handleUpdate(nextProfile);
    if (ok) {
      previewCtx?.updateProfile({ avatarUrl: nextAvatarUrl });
    } else {
      setAvatarUrl(prevAvatarUrl);
      setProfile(prevProfile);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12 text-on-surface-variant text-sm">
        {t("settings.loadingProfile")}
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4">
          <AvatarUploadCard
            displayName={profile.displayName}
            username={profile.username}
            avatarUrl={avatarUrl}
            onAvatarChange={(url) => void handleAvatarChange(url)}
          />
        </div>
        <div className="lg:col-span-8">
          <ProfileFieldsForm
            profile={profile}
            setProfile={setProfile}
            initialEmail={initialEmail}
            hasPassword={hasPassword}
            onSubmit={(e) => {
              e.preventDefault();
              void handleSaveAndSync(profile);
            }}
            isSaving={isSaving}
            statusMessage={statusMessage}
          />
        </div>
      </div>

      <MarketingPixelsCard
        profile={profile}
        setProfile={setProfile}
        onSave={() => void handleSaveAndSync(profile)}
        isSaving={isSaving}
        statusMessage={statusMessage}
      />

      <CustomDomainCard />

      <div className="p-5 rounded-2xl bg-surface-container-low border border-outline-variant/30 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary/15 text-primary flex items-center justify-center">
            <ShoppingBag className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-on-surface">{t("settings.storeMovedTitle")}</h4>
            <p className="text-xs text-on-surface-variant">{t("settings.storeMovedDesc")}</p>
          </div>
        </div>
        <Link
          href="/dashboard/orders?tab=products"
          className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center gap-1.5"
        >
          <span>{t("settings.openStoreBtn")}</span>
          <ArrowLeft className="w-3.5 h-3.5 ltr:rotate-180" />
        </Link>
      </div>
    </section>
  );
}
