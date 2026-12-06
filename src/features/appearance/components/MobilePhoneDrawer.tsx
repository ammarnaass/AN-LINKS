"use client";

import React, { useId } from "react";
import { Smartphone, X } from "lucide-react";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { useEscapeKey } from "@/shared/ui/modal-a11y";
import { PhoneMockup } from "@/shared/ui/phone/PhoneMockup";
import { PreviewState, toPhoneMockupProps } from "@/features/dashboard";

export interface MobilePhoneDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  preview: PreviewState;
}

export function MobilePhoneDrawer({ isOpen, onClose, preview }: MobilePhoneDrawerProps) {
  const { t, locale, direction } = useTranslation();
  const titleId = useId();
  useEscapeKey(isOpen, onClose);
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      dir={direction}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={`fixed inset-0 z-50 lg:hidden flex flex-col justify-end bg-black/70 backdrop-blur-sm p-4 animate-in fade-in ${getFontClass(locale)}`}
    >
      <div className="bg-surface-container-low border border-outline-variant/30 rounded-3xl p-4 max-h-[92vh] overflow-y-auto flex flex-col items-center relative">
        <div className="w-full flex items-center justify-between pb-3 border-b border-white/10 mb-4">
          <div className="flex items-center gap-1.5 font-bold text-sm text-on-surface">
            <Smartphone className="w-4 h-4 text-primary" />
            <span id={titleId}>{t("appearance.mobileDrawerTitle")}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-surface-container text-on-surface-variant hover:text-on-surface"
            aria-label={t("appearance.closePreview")}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <PhoneMockup showFloatingCards={false} {...toPhoneMockupProps(preview)} />
      </div>
    </div>
  );
}
