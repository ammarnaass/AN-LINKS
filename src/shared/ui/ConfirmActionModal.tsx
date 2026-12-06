"use client";

import React, { useEffect, useId, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { AppButton } from "./AppButton";
import { useEscapeKey } from "./modal-a11y";

export interface ConfirmActionModalProps {
  isOpen: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "primary";
  isLoading?: boolean;
  inputLabel?: string;
  inputPlaceholder?: string;
  defaultValue?: string;
  onClose: () => void;
  onConfirm: (inputValue?: string) => Promise<void> | void;
}

export function ConfirmActionModal(props: ConfirmActionModalProps) {
  const { isOpen, title, description, confirmLabel, cancelLabel, variant = "danger", isLoading = false, inputLabel, inputPlaceholder, defaultValue = "", onClose, onConfirm } = props;
  const { t, locale, direction } = useTranslation();
  const titleId = useId();
  const hasInput = inputLabel !== undefined || inputPlaceholder !== undefined;
  const [inputValue, setInputValue] = useState(defaultValue);

  useEffect(() => { if (isOpen) setInputValue(defaultValue); }, [isOpen, defaultValue]);
  useEscapeKey(isOpen && !isLoading, onClose);
  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onConfirm(hasInput ? inputValue : undefined);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      dir={direction}
      onClick={(e) => e.target === e.currentTarget && !isLoading && onClose()}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150 ${getFontClass(locale)}`}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl bg-surface-container-low border border-outline-variant/30 shadow-2xl p-6 space-y-4 text-start"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${variant === "danger" ? "bg-error/15 text-error" : "bg-primary/15 text-primary"}`}>
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h3 id={titleId} className="text-base font-bold text-on-surface">{title}</h3>
          </div>
          <button type="button" onClick={onClose} disabled={isLoading} aria-label={t("common.close")} className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {description && <p className="text-xs text-on-surface-variant leading-relaxed">{description}</p>}

        {hasInput && (
          <div className="space-y-1.5">
            {inputLabel && <label className="block text-xs font-semibold text-on-surface">{inputLabel}</label>}
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={inputPlaceholder}
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container border border-outline-variant/40 text-xs text-on-surface outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-outline-variant/20">
          <AppButton type="button" variant="ghost" size="sm" onClick={onClose} disabled={isLoading}>{cancelLabel || t("common.cancel")}</AppButton>
          <AppButton type="submit" variant={variant === "danger" ? "danger" : "primary"} size="sm" isLoading={isLoading}>{confirmLabel || t("common.confirm")}</AppButton>
        </div>
      </form>
    </div>
  );
}
