"use client";

import React, { useEffect, useRef, useState } from "react";
import { MessageSquareCode, Plus, Trash2, Loader2, Info } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { ConfirmActionModal } from "@/shared/ui";
import { AutoDmRuleDTO, SocialPlatform } from "../types/social-autodm.types";

export function SocialAutoDmCard() {
  const { t, direction } = useTranslation();
  const [rules, setRules] = useState<AutoDmRuleDTO[]>([]);
  const [platform, setPlatform] = useState<SocialPlatform>("INSTAGRAM");
  const [triggerKeyword, setTriggerKeyword] = useState("");
  const defaultReply = t("settings.autoDmDefaultReply");
  const [replyMessage, setReplyMessage] = useState(defaultReply);
  const replyEditedRef = useRef(false);
  const [customUrl, setCustomUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!replyEditedRef.current) {
      setReplyMessage(defaultReply);
    }
  }, [defaultReply]);

  useEffect(() => {
    let active = true;
    fetch("/api/settings/social-autodm/rules")
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!active) return;
        if (r.ok && d?.success) {
          setRules(d.rules || []);
        } else {
          setError(d?.error || t("settings.autoDmLoadError"));
        }
      })
      .catch(() => {
        if (active) setError(t("settings.autoDmNetworkError"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (platform !== "INSTAGRAM") {
      setError(t("settings.autoDmUnsupportedPlatform"));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/settings/social-autodm/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform: "INSTAGRAM",
          triggerKeyword,
          replyMessage,
          targetType: customUrl.trim() ? "CUSTOM_URL" : "BIO",
          customUrl: customUrl.trim() || undefined,
        }),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok || !d?.success) {
        setError(d?.error || t("settings.autoDmAddError"));
        return;
      }
      setRules((prev) => [d.rule, ...prev]);
      setTriggerKeyword("");
      setCustomUrl("");
    } catch {
      setError(t("settings.autoDmNetworkError"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (deletingId === id) return;
    setError(null);
    setDeletingId(id);
    try {
      const res = await fetch(`/api/settings/social-autodm/rules?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        setError(d?.error || t("settings.autoDmDeleteError"));
        return;
      }
      setRules((prev) => prev.filter((r) => r.id !== id));
      setConfirmDeleteId(null);
    } catch {
      setError(t("settings.autoDmNetworkError"));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div
      dir={direction}
      className="bg-surface-container-low rounded-2xl p-6 lg:p-8 space-y-5 shadow-xl border border-outline-variant/30 text-start"
    >
      <div className="flex items-center gap-3 border-b border-outline-variant/20 pb-4">
        <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-400 shrink-0">
          <MessageSquareCode className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-base font-bold text-on-surface">{t("settings.autoDmTitle")}</h3>
          <p className="text-xs text-on-surface-variant">{t("settings.autoDmSubtitle")}</p>
        </div>
      </div>

      <div className="p-3 rounded-xl bg-primary/10 border border-primary/25 text-[11px] text-on-surface flex items-start gap-2">
        <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
        <span>{t("settings.autoDmGlobalTokenNotice")}</span>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-error/10 text-error text-xs font-semibold">{error}</div>
      )}

      <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
        <select
          value={platform}
          onChange={(e) => {
            const next = e.target.value as SocialPlatform;
            setPlatform(next === "INSTAGRAM" ? "INSTAGRAM" : "INSTAGRAM");
          }}
          className="sm:col-span-3 px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface"
        >
          <option value="INSTAGRAM">Instagram</option>
          <option value="TIKTOK" disabled>
            TikTok ({t("settings.autoDmComingSoon")})
          </option>
          <option value="X" disabled>
            X / Twitter ({t("settings.autoDmComingSoon")})
          </option>
        </select>
        <input
          type="text"
          required
          value={triggerKeyword}
          onChange={(e) => setTriggerKeyword(e.target.value)}
          placeholder={t("settings.autoDmKeywordPlaceholder")}
          className="sm:col-span-4 px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface"
        />
        <input
          type="url"
          value={customUrl}
          onChange={(e) => setCustomUrl(e.target.value)}
          placeholder={t("settings.autoDmCustomUrlPlaceholder")}
          dir="ltr"
          className="sm:col-span-5 px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface"
        />
        <input
          type="text"
          required
          value={replyMessage}
          onChange={(e) => {
            replyEditedRef.current = true;
            setReplyMessage(e.target.value);
          }}
          placeholder={t("settings.autoDmReplyPlaceholder")}
          className="sm:col-span-9 px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface"
        />
        <button
          type="submit"
          disabled={saving}
          className="sm:col-span-3 px-4 py-2 rounded-xl bg-primary text-on-primary font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          <span>{t("settings.autoDmAddRule")}</span>
        </button>
      </form>

      <div className="space-y-2">
        {loading ? (
          <div className="py-4 text-center text-xs text-on-surface-variant">
            {t("settings.autoDmLoading")}
          </div>
        ) : rules.length === 0 ? (
          <div className="py-4 text-center text-xs text-on-surface-variant">
            {t("settings.autoDmEmpty")}
          </div>
        ) : null}
        {rules.map((r) => (
          <div
            key={r.id}
            className="p-3 rounded-xl bg-surface-container border border-outline-variant/20 flex items-center justify-between gap-3 text-xs"
          >
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-primary/15 text-primary font-mono text-[10px] font-bold">
                  {r.platform}
                </span>
                <span className="font-bold text-on-surface">
                  {t("settings.autoDmKeywordLabel")} &quot;{r.triggerKeyword}&quot;
                </span>
                <span className="text-[11px] text-on-surface-variant">
                  ({t("settings.autoDmRepliesCount", { count: r.triggerCount })})
                </span>
              </div>
              <p className="text-[11px] text-on-surface-variant truncate">{r.replyMessage}</p>
            </div>
            <button
              type="button"
              disabled={deletingId === r.id}
              onClick={() => setConfirmDeleteId(r.id)}
              aria-label={t("common.delete")}
              className="p-1.5 rounded-lg text-on-surface-variant hover:text-error cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      <ConfirmActionModal
        isOpen={Boolean(confirmDeleteId)}
        title={t("common.delete")}
        description={t("settings.autoDmDeleteConfirm")}
        confirmLabel={t("common.delete")}
        isLoading={Boolean(deletingId)}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          if (confirmDeleteId) return handleDelete(confirmDeleteId);
        }}
      />
    </div>
  );
}
