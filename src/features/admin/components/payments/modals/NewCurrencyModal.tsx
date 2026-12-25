"use client";

import React, { useState, useEffect, useId } from "react";
import { CreateCurrencyInput } from "../../../types/admin.types";
import { AppButton, useEscapeKey } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { X, Plus, AlertCircle, Coins } from "lucide-react";
import { NewCurrencyFields } from "./NewCurrencyFields";
import {
  INITIAL_NEW_CURRENCY_FORM,
  buildCreateCurrencyInput,
  validateNewCurrencyForm,
  type NewCurrencyFormState,
} from "./new-currency.helper";

export interface NewCurrencyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (input: CreateCurrencyInput) => Promise<boolean>;
  isSaving?: boolean;
}

export function NewCurrencyModal({
  isOpen, onClose, onAdd, isSaving = false,
}: NewCurrencyModalProps) {
  const { t, locale, direction } = useTranslation();
  const titleId = useId();
  const [form, setForm] = useState<NewCurrencyFormState>(INITIAL_NEW_CURRENCY_FORM);
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setForm(INITIAL_NEW_CURRENCY_FORM);
      setStatusMessage(null);
    }
  }, [isOpen]);

  useEscapeKey(isOpen && !isSaving, onClose);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    const validationError = validateNewCurrencyForm(form);
    if (validationError === "iso") {
      setStatusMessage({ type: "error", text: t("admin.financials.currencies.newErrIso") });
      return;
    }
    if (validationError === "fields") {
      setStatusMessage({ type: "error", text: t("admin.financials.currencies.newErrFields") });
      return;
    }

    const success = await onAdd(buildCreateCurrencyInput(form));
    if (success) {
      setStatusMessage({ type: "success", text: t("admin.financials.currencies.newOk") });
      setTimeout(() => onClose(), 800);
    } else {
      setStatusMessage({ type: "error", text: t("admin.financials.currencies.newErrDup") });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200 ${getFontClass(locale)}`}
      dir={direction}
      onClick={(e) => { if (e.target === e.currentTarget && !isSaving) onClose(); }}
    >
      <div className="relative w-full max-w-md rounded-3xl bg-surface-container-lowest border border-outline-variant/30 shadow-2xl p-6 sm:p-7 max-h-[92vh] overflow-y-auto">
        <button onClick={onClose} type="button" aria-label={t("admin.shell.closeModal")} className="absolute top-5 end-5 p-2 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-5 pb-4 border-b border-outline-variant/20">
          <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
            <Coins className="w-5 h-5" />
          </div>
          <div>
            <h3 id={titleId} className="text-lg font-black text-on-surface">{t("admin.financials.currencies.newTitle")}</h3>
            <p className="text-xs text-on-surface-variant">{t("admin.financials.currencies.newSubtitle")}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <NewCurrencyFields
            form={form}
            onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
            t={t}
          />

          {statusMessage && (
            <div className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${statusMessage.type === "success" ? "bg-primary/10 text-primary border border-primary/20" : "bg-error/10 text-error border border-error/20"}`}>
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{statusMessage.text}</span>
            </div>
          )}

          <div className="pt-2">
            <AppButton type="submit" variant="primary" className="w-full py-2.5 rounded-xl font-bold text-xs" disabled={isSaving}>
              <Plus className="w-4 h-4 me-1.5" />
              <span>{isSaving ? t("admin.financials.currencies.savingBtn") : t("admin.financials.currencies.submitAddBtn")}</span>
            </AppButton>
          </div>
        </form>
      </div>
    </div>
  );
}
