"use client";

import React from "react";
import { Send, Key, Copy, Check, Trash2, RefreshCw } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

interface CreatorWebhookFormSectionProps {
  url: string;
  events: string[];
  secret: string;
  availableEvents: Array<{ id: string; label: string }>;
  saving: boolean;
  pinging: boolean;
  copied: boolean;
  onUrlChange: (val: string) => void;
  onToggleEvent: (eventId: string) => void;
  onCopySecret: () => void;
  onSave: (e: React.FormEvent) => void;
  onPing: () => void;
  onOpenDeleteConfirm: () => void;
}

/** Form controls for configuring webhook endpoint URL, subscribed events, secret copy, ping, and delete. */
export function CreatorWebhookFormSection({
  url,
  events,
  secret,
  availableEvents,
  saving,
  pinging,
  copied,
  onUrlChange,
  onToggleEvent,
  onCopySecret,
  onSave,
  onPing,
  onOpenDeleteConfirm,
}: CreatorWebhookFormSectionProps) {
  const { t } = useTranslation();

  return (
    <form onSubmit={onSave} className="space-y-4">
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-on-surface-variant">{t("settings.webhooksUrlLabel")}</label>
        <input
          type="url"
          value={url}
          onChange={(e) => onUrlChange(e.target.value)}
          placeholder="https://hook.eu1.make.com/..."
          className="w-full bg-surface-container px-3.5 py-2.5 rounded-xl border border-outline-variant/30 text-on-surface text-sm font-mono text-start focus:outline-none focus:ring-2 focus:ring-primary/40"
          dir="ltr"
          required
        />
      </div>

      <div className="space-y-2">
        <label className="text-xs font-medium text-on-surface-variant">{t("settings.webhooksEventsLabel")}</label>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          {availableEvents.map((ev) => (
            <label key={ev.id} className="flex items-center gap-2 p-2.5 rounded-xl bg-surface-container border border-outline-variant/20 cursor-pointer hover:bg-surface-container-high transition text-xs">
              <input type="checkbox" checked={events.includes(ev.id)} onChange={() => onToggleEvent(ev.id)} className="rounded text-primary focus:ring-primary/40" />
              <span className="text-on-surface font-medium">{ev.label}</span>
            </label>
          ))}
        </div>
      </div>

      {secret && (
        <div className="p-3 bg-surface-container rounded-xl border border-outline-variant/30 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-on-surface flex items-center gap-1.5">
              <Key className="w-3.5 h-3.5 text-primary" /> {t("settings.webhooksSecretLabel")}
            </span>
            <button type="button" onClick={onCopySecret} className="text-primary hover:underline flex items-center gap-1 font-bold">
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? t("settings.webhooksCopiedSecret") : t("settings.webhooksCopySecret")}</span>
            </button>
          </div>
          <code className="block text-[11px] font-mono text-on-surface-variant break-all" dir="ltr">{secret}</code>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-outline-variant/20">
        <div className="flex items-center gap-2">
          <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-primary text-on-primary font-bold text-xs shadow hover:opacity-90 disabled:opacity-50 transition">
            {saving ? t("common.saving") : t("settings.webhooksSaveBtn")}
          </button>
          {url && (
            <button type="button" onClick={onPing} disabled={pinging || saving} className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface font-bold text-xs hover:bg-surface-container-highest disabled:opacity-50 transition flex items-center gap-1.5 border border-outline-variant/30">
              {pinging ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5 text-primary" />}
              <span>{t("settings.webhooksPingBtn")}</span>
            </button>
          )}
        </div>
        {secret && (
          <button type="button" onClick={onOpenDeleteConfirm} className="px-3 py-2 text-xs font-semibold text-error hover:bg-error/10 rounded-xl transition flex items-center gap-1 cursor-pointer">
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t("common.delete")}</span>
          </button>
        )}
      </div>
    </form>
  );
}
