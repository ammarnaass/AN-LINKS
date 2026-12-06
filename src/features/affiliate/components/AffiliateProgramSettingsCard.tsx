"use client";

import React, { useEffect, useState } from "react";
import { Users, Save, Loader2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { CreatorAffiliateProgramDTO } from "../types/creator-affiliate.types";

export function AffiliateProgramSettingsCard() {
  const { t, direction } = useTranslation();
  const [program, setProgram] = useState<CreatorAffiliateProgramDTO | null>(null);
  const [isEnabled, setIsEnabled] = useState(true);
  const [rate, setRate] = useState("20");
  const [cookieDays, setCookieDays] = useState("30");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/affiliate/program")
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!active) return;
        if (r.ok && d?.success && d.program) {
          setProgram(d.program);
          setIsEnabled(Boolean(d.program.isEnabled));
          setRate(String(d.program.defaultCommissionRate ?? 20));
          setCookieDays(String(d.program.cookieDurationDays ?? 30));
        } else {
          setError(d?.error || t("affiliate.loadProgramError"));
        }
      })
      .catch(() => {
        if (active) setError(t("affiliate.loadProgramNetworkError"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setError(null);
    try {
      const res = await fetch("/api/affiliate/program", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isEnabled,
          defaultCommissionRate: Number(rate),
          cookieDurationDays: Number(cookieDays),
        }),
      });
      const d = await res.json().catch(() => null);
      if (res.ok && d?.success) {
        setProgram(d.program);
        setMsg(t("affiliate.saveProgramSuccess"));
      } else {
        setError(d?.error || t("affiliate.saveProgramError"));
      }
    } catch {
      setError(t("affiliate.saveProgramNetworkError"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form dir={direction} onSubmit={handleSave} className="p-6 rounded-3xl bg-surface-container-low border border-outline-variant/30 space-y-5">
      <div className="flex items-center justify-between border-b border-outline-variant/20 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-primary/15 text-primary flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-on-surface">{t("affiliate.programTitle")}</h3>
            <p className="text-xs text-on-surface-variant">{t("affiliate.programSubtitle")}</p>
          </div>
        </div>
        <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
          <input type="checkbox" checked={isEnabled} onChange={(e) => setIsEnabled(e.target.checked)} className="rounded text-primary" />
          <span>{isEnabled ? t("affiliate.enabled") : t("affiliate.disabled")}</span>
        </label>
      </div>

      {loading && <div className="text-xs text-on-surface-variant">{t("affiliate.loadingSettings")}</div>}
      {error && <div className="p-3 rounded-xl bg-error/10 text-error text-xs font-semibold">{error}</div>}
      {msg && <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-500 text-xs font-semibold">{msg}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div className="space-y-1.5">
          <label className="font-semibold text-on-surface-variant block">{t("affiliate.commissionRateLabel")}</label>
          <input
            type="number"
            min={1}
            max={90}
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface font-mono"
          />
        </div>
        <div className="space-y-1.5">
          <label className="font-semibold text-on-surface-variant block">{t("affiliate.cookieDaysLabel")}</label>
          <input
            type="number"
            min={1}
            max={180}
            value={cookieDays}
            onChange={(e) => setCookieDays(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface font-mono"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button type="submit" disabled={saving || loading} className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{t("affiliate.saveSettingsBtn")}</span>
        </button>
      </div>
    </form>
  );
}
