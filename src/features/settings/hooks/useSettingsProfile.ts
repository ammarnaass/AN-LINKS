"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useTranslation } from "@/shared/i18n";
import { fetchProfileSettings, updateProfileSettings } from "../services/settings.client";
import { ProfileSettingsInput } from "../validators/settings.validator";

export function useSettingsProfile() {
  const { t } = useTranslation();
  const sessionCtx = useSession();
  const [profile, setProfile] = useState<ProfileSettingsInput>({
    displayName: "",
    username: "",
    email: "",
    bio: "",
    phone: "",
    location: "",
    seoIndexing: true,
    metaPixelId: "",
    tiktokPixelId: "",
    googleAnalyticsId: "",
    snapchatPixelId: "",
  });
  const [initialEmail, setInitialEmail] = useState("");
  const [hasPassword, setHasPassword] = useState(true);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    fetchProfileSettings()
      .then((res) => {
        if (mounted && res.data) {
          setProfile({
            displayName: res.data.displayName || "",
            username: res.data.username || "",
            email: res.data.email || "",
            bio: res.data.bio || "",
            phone: res.data.phone || "",
            location: res.data.location || "",
            seoIndexing: res.data.seoIndexing !== false,
            metaPixelId: res.data.metaPixelId || "",
            tiktokPixelId: res.data.tiktokPixelId || "",
            googleAnalyticsId: res.data.googleAnalyticsId || "",
            snapchatPixelId: res.data.snapchatPixelId || "",
          });
          setInitialEmail(res.data.email || "");
          setHasPassword(res.data.hasPassword !== false);
          setAvatarUrl(res.data.avatarUrl || null);
        }
      })
      .catch((err) => {
        if (mounted) setStatusMessage({ type: "error", text: err.message });
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const handleUpdate = async (input: ProfileSettingsInput): Promise<boolean> => {
    setIsSaving(true);
    setStatusMessage(null);
    try {
      const res = await updateProfileSettings(input);
      setProfile((prev) => ({ ...prev, ...res.data, currentPassword: "" }));
      if (res.data?.email) {
        setInitialEmail(res.data.email);
      }
      await sessionCtx?.update?.().catch(() => {});
      setStatusMessage({ type: "success", text: t("settings.profileSavedSuccess") });
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t("settings.profileSaveFailed");
      setStatusMessage({ type: "error", text: msg });
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  return {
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
  };
}
