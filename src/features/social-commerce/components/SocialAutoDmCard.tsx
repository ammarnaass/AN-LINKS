"use client";

import React, { useEffect, useRef, useState } from "react";
import { MessageSquareCode, Info } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { ConfirmActionModal } from "@/shared/ui";
import { AutoDmRuleDTO, SocialPlatform } from "../types/social-autodm.types";
import {
  createAutoDmRule,
  deleteAutoDmRule,
  fetchAutoDmRules,
} from "../services/social-commerce.client";
import { AutoDmRuleForm } from "./AutoDmRuleForm";
import { AutoDmRulesList } from "./AutoDmRulesList";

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
    if (!replyEditedRef.current) setReplyMessage(defaultReply);
  }, [defaultReply]);

  useEffect(() => {
    let active = true;
    fetchAutoDmRules()
      .then(({ ok, data }) => {
        if (!active) return;
        if (ok && data.success) setRules(data.rules || []);
        else setError(data.error || t("settings.autoDmLoadError"));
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
      const { ok, data } = await createAutoDmRule({
        platform: "INSTAGRAM",
        triggerKeyword,
        replyMessage,
        targetType: customUrl.trim() ? "CUSTOM_URL" : "BIO",
        customUrl: customUrl.trim() || undefined,
      });
      if (!ok || !data.success || !data.rule) {
        setError(data.error || t("settings.autoDmAddError"));
        return;
      }
      setRules((prev) => [data.rule!, ...prev]);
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
      const { ok, data } = await deleteAutoDmRule(id);
      if (!ok) {
        setError(data.error || t("settings.autoDmDeleteError"));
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
    <div dir={direction} className="bg-surface-container-low rounded-2xl p-6 lg:p-8 space-y-5 shadow-xl border border-outline-variant/30 text-start">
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

      {error && <div className="p-3 rounded-xl bg-error/10 text-error text-xs font-semibold">{error}</div>}

      <AutoDmRuleForm
        platform={platform}
        triggerKeyword={triggerKeyword}
        customUrl={customUrl}
        replyMessage={replyMessage}
        saving={saving}
        onPlatformChange={setPlatform}
        onTriggerKeywordChange={setTriggerKeyword}
        onCustomUrlChange={setCustomUrl}
        onReplyMessageChange={(val) => {
          replyEditedRef.current = true;
          setReplyMessage(val);
        }}
        onSubmit={handleAdd}
      />

      <AutoDmRulesList rules={rules} loading={loading} deletingId={deletingId} onRequestDelete={setConfirmDeleteId} />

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
