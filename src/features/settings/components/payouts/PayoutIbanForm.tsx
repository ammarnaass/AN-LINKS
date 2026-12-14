"use client";

import React, { useState, useEffect } from "react";
import { Check, Building2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { PayoutProfileDTO } from "../../types/settings-billing.types";
import { validateGccBankIban } from "../../validators/gcc-iban.validator";
import type { SaudiBank } from "../../constants/saudi-banks";

interface PayoutIbanFormProps {
  profile: PayoutProfileDTO | null;
  hasPassword?: boolean;
  onSave: (iban: string, beneficiaryName: string, currentPassword?: string) => Promise<void>;
}

export function PayoutIbanForm({ profile, hasPassword = true, onSave }: PayoutIbanFormProps) {
  const { t, locale } = useTranslation();
  const [iban, setIban] = useState("");
  const [beneficiaryName, setBeneficiaryName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [detectedBank, setDetectedBank] = useState<SaudiBank | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isIbanChanged =
    iban.replace(/\s+/g, "").toUpperCase() !== (profile?.iban || "").toUpperCase();

  useEffect(() => {
    if (profile) {
      setIban(profile.iban || "");
      setBeneficiaryName(profile.beneficiaryName || "");
      if (profile.iban) {
        const res = validateGccBankIban(profile.iban);
        setDetectedBank(res.valid && res.bank ? res.bank : null);
      }
    }
  }, [profile]);

  const handleIbanChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/\s+/g, "").toUpperCase();
    setIban(val);
    const res = validateGccBankIban(val);
    setDetectedBank(res.valid && res.bank ? res.bank : null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      await onSave(iban, beneficiaryName, currentPassword || undefined);
      setCurrentPassword("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("settings.ibanSaveError"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-surface-container-low rounded-2xl p-6 lg:p-8 space-y-4 shadow-xl border border-outline-variant/30 flex-1"
    >
      <div className="flex items-center justify-between border-b border-outline-variant/20 pb-3">
        <div>
          <h3 className="font-bold text-on-surface text-base">{t("settings.ibanFormTitle")}</h3>
          <p className="text-xs text-on-surface-variant">{t("settings.ibanFormSubtitle")}</p>
        </div>
        {profile?.isVerified && (
          <span className="px-2.5 py-1 rounded-full bg-primary/20 text-primary text-xs font-mono font-bold flex items-center gap-1">
            <Check className="w-3.5 h-3.5" />
            <span>{t("settings.ibanVerified")}</span>
          </span>
        )}
      </div>

      {error && <div className="p-3 rounded-xl bg-error/10 text-error text-xs font-semibold">{error}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-on-surface-variant">{t("settings.ibanLabel")}</label>
          <input
            type="text"
            value={iban}
            onChange={handleIbanChange}
            placeholder={t("settings.ibanPlaceholder")}
            className="w-full bg-surface-container px-3.5 py-2.5 rounded-xl border border-outline-variant/30 text-on-surface font-mono text-xs text-start focus:outline-none focus:ring-2 focus:ring-primary/40"
            dir="ltr"
            maxLength={34}
            required
          />
          {detectedBank && (
            <p className="text-[11px] text-primary flex items-center gap-1 mt-1 font-semibold">
              <Building2 className="w-3.5 h-3.5" />
              <span>{locale === "ar" ? detectedBank.nameAr : detectedBank.nameEn}</span>
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-on-surface-variant">{t("settings.beneficiaryLabel")}</label>
          <input
            type="text"
            value={beneficiaryName}
            onChange={(e) => setBeneficiaryName(e.target.value)}
            placeholder={t("settings.beneficiaryPlaceholder")}
            className="w-full bg-surface-container px-3.5 py-2.5 rounded-xl border border-outline-variant/30 text-on-surface text-xs focus:outline-none focus:ring-2 focus:ring-primary/40"
            required
          />
        </div>

        {hasPassword && isIbanChanged && (
          <div className="space-y-1.5 md:col-span-2">
            <label className="text-xs font-semibold text-amber-400">
              {t("settings.ibanStepUpPasswordLabel")}
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder={t("settings.ibanStepUpPasswordPlaceholder")}
              className="w-full bg-surface-container px-3.5 py-2.5 rounded-xl border border-amber-500/40 text-on-surface text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/40"
            />
          </div>
        )}
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={isSaving}
          className="px-6 py-2.5 rounded-xl bg-primary text-on-primary font-bold text-xs shadow-lg hover:opacity-90 disabled:opacity-50 transition"
        >
          {isSaving ? t("settings.ibanSaving") : t("settings.ibanSaveBtn")}
        </button>
      </div>
    </form>
  );
}
