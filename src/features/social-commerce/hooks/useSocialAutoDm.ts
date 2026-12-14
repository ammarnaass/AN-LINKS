"use client";

import type React from "react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { AutoDmRuleDTO, SocialPlatform } from "../types/social-autodm.types";
import {
  createAutoDmRule,
  deleteAutoDmRule,
  fetchAutoDmRules,
} from "../services/social-commerce.client";

/** Manages Instagram Auto-DM rules loading, creation, and deletion state. */
export function useSocialAutoDm() {
  const { t } = useTranslation();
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

  return {
    rules,
    platform,
    setPlatform,
    triggerKeyword,
    setTriggerKeyword,
    replyMessage,
    setReplyMessage: (msg: string) => {
      replyEditedRef.current = true;
      setReplyMessage(msg);
    },
    customUrl,
    setCustomUrl,
    loading,
    saving,
    deletingId,
    confirmDeleteId,
    setConfirmDeleteId,
    error,
    handleAdd,
    handleDelete,
  };
}
