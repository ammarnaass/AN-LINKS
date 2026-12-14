"use client";

import type React from "react";
import { useEffect, useState } from "react";
import { PlatformDTO } from "@/features/links";
import { useTranslation } from "@/shared/i18n";
import { PlatformUpsertInput } from "../types/admin.types";
import { saveAdminPlatform } from "../services/admin-content.client";

const DEFAULT_FORM: PlatformUpsertInput = {
  slug: "",
  nameAr: "",
  nameEn: "",
  category: "SOCIAL",
  defaultIcon: "globe",
  brandColor: "#4EDEA3",
  domainPattern: "",
  urlPlaceholder: "https://",
  isEnabled: true,
  sortOrder: 0,
};

/** Manages create/edit form state and saving for a supported platform item. */
export function usePlatformModal(
  isOpen: boolean,
  platform: PlatformDTO | null,
  onSaved: (platform: PlatformDTO) => void,
  onClose: () => void
) {
  const { t } = useTranslation();
  const [formData, setFormData] = useState<PlatformUpsertInput>(DEFAULT_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (platform) {
      setFormData({
        slug: platform.slug,
        nameAr: platform.nameAr,
        nameEn: platform.nameEn,
        category: platform.category,
        defaultIcon: platform.defaultIcon,
        brandColor: platform.brandColor,
        domainPattern: platform.domainPattern,
        urlPlaceholder: platform.urlPlaceholder,
        isEnabled: platform.isEnabled,
        sortOrder: platform.sortOrder,
      });
    } else {
      setFormData(DEFAULT_FORM);
    }
    setError(null);
  }, [platform, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const { ok, data } = await saveAdminPlatform(
        platform?.id,
        formData as unknown as Record<string, unknown>
      );
      if (!ok || !data.success || !data.platform) {
        throw new Error(data.error || t("admin.links.modalSaveError"));
      }
      onSaved(data.platform);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("common.error"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return { formData, setFormData, isSubmitting, error, handleSubmit };
}
