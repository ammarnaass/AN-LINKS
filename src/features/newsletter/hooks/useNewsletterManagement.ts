"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useTranslation } from "@/shared/i18n";
import {
  NewsletterSettings,
  SubscriberItem,
  NewsletterStats,
  NewsletterBroadcastItem,
  BroadcastPayload,
} from "../types/newsletter.types";
import * as service from "../services/newsletter.service";

export function useNewsletterManagement() {
  const { t } = useTranslation();
  const [settings, setSettings] = useState<NewsletterSettings>({
    newsletterEnabled: true,
    newsletterTitle: "",
    newsletterSubtitle: "",
    newsletterButtonText: "",
    displayName: "",
    accentColor: "#3B82F6",
  });
  const [stats, setStats] = useState<NewsletterStats>({
    total: 0,
    active: 0,
    unsubscribed: 0,
    thisMonth: 0,
  });
  const [subscribers, setSubscribers] = useState<SubscriberItem[]>([]);
  const [broadcasts, setBroadcasts] = useState<NewsletterBroadcastItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [isLoading, setIsLoading] = useState(true);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [isSendingBroadcast, setIsSendingBroadcast] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState(false);

  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const subRequestSeqRef = useRef(0);

  const clearFeedback = () => {
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    setFeedback(null);
  };

  const showNotification = useCallback((type: "success" | "error", message: string) => {
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    setFeedback({ type, message });
    feedbackTimerRef.current = setTimeout(() => setFeedback(null), 4000);
  }, []);

  const loadSubscribers = useCallback(async () => {
    const seq = ++subRequestSeqRef.current;
    try {
      const res = await service.fetchSubscribers(searchQuery, statusFilter);
      if (seq !== subRequestSeqRef.current) return;
      setSubscribers(res.subscribers);
      setStats(res.stats);
    } catch {
      if (seq === subRequestSeqRef.current) {
        showNotification("error", t("newsletter.hookLoadSubsErr"));
      }
    }
  }, [searchQuery, statusFilter, showNotification, t]);

  const loadBroadcasts = useCallback(async () => {
    const data = await service.fetchBroadcasts();
    setBroadcasts(data);
  }, []);

  const loadSettings = useCallback(async () => {
    const data = await service.fetchNewsletterSettings();
    if (data) setSettings(data);
  }, []);

  const refreshAll = useCallback(async () => {
    setIsLoading(true);
    try {
      await Promise.all([loadSettings(), loadSubscribers(), loadBroadcasts()]);
    } catch {
      showNotification("error", t("newsletter.hookLoadAllErr"));
    } finally {
      setIsLoading(false);
    }
  }, [loadSettings, loadSubscribers, loadBroadcasts, showNotification, t]);

  useEffect(() => {
    void (async () => {
      setIsLoading(true);
      try {
        await Promise.all([loadSettings(), loadBroadcasts()]);
      } catch {
        showNotification("error", t("newsletter.hookLoadSettingsErr"));
      } finally {
        setIsLoading(false);
      }
    })();
  }, [loadSettings, loadBroadcasts, showNotification, t]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadSubscribers();
    }, 250);
    return () => clearTimeout(t);
  }, [loadSubscribers]);

  const handleSaveSettings = async (overrides?: Partial<NewsletterSettings>) => {
    setIsSavingSettings(true);
    try {
      const toSave = overrides ? { ...settings, ...overrides } : settings;
      const res = await service.updateNewsletterSettings(toSave);
      if (res.success) {
        if (overrides) setSettings(toSave);
        showNotification("success", t("newsletter.hookSaveSuccess"));
      } else {
        showNotification("error", res.error || t("newsletter.hookSaveErr"));
      }
    } catch {
      showNotification("error", t("newsletter.hookSaveNetErr"));
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleAddSubscriber = async (email: string, name?: string) => {
    try {
      const res = await service.addSubscriber(email, name);
      if (res.success) {
        showNotification("success", t("newsletter.hookAddSuccess"));
        setIsAddModalOpen(false);
        await loadSubscribers();
        return true;
      }
      showNotification("error", res.error || t("newsletter.hookAddErr"));
      return false;
    } catch {
      showNotification("error", t("newsletter.hookAddNetErr"));
      return false;
    }
  };

  const handleToggleSubscriberStatus = async (sub: SubscriberItem) => {
    try {
      const nextStatus = sub.status === "ACTIVE" ? "UNSUBSCRIBED" : "ACTIVE";
      const res = await service.updateSubscriberStatus(sub.id, nextStatus);
      if (res.success) {
        showNotification("success", t("newsletter.hookToggleSuccess", { email: sub.email }));
        await loadSubscribers();
      } else {
        showNotification("error", res.error || t("newsletter.hookToggleErr"));
      }
    } catch {
      showNotification("error", t("newsletter.hookToggleNetErr"));
    }
  };

  const handleDeleteSubscriber = async (id: string) => {
    try {
      const res = await service.deleteSubscriber(id);
      if (res.success) {
        showNotification("success", t("newsletter.hookDeleteSuccess"));
        await loadSubscribers();
      } else {
        showNotification("error", res.error || t("newsletter.hookDeleteErr"));
      }
    } catch {
      showNotification("error", t("newsletter.hookDeleteNetErr"));
    }
  };

  const handleSendBroadcast = async (payload: BroadcastPayload) => {
    setIsSendingBroadcast(true);
    try {
      const res = await service.sendBroadcast(payload);
      if (res.success) {
        showNotification("success", res.message || t("newsletter.hookSendSuccess"));
        if (!payload.testOnly) {
          setIsBroadcastModalOpen(false);
          await loadBroadcasts();
        }
        return true;
      }
      showNotification("error", res.error || t("newsletter.hookSendErr"));
      return false;
    } catch {
      showNotification("error", t("newsletter.hookSendNetErr"));
      return false;
    } finally {
      setIsSendingBroadcast(false);
    }
  };

  return {
    settings,
    setSettings,
    stats,
    subscribers,
    broadcasts,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    isLoading,
    isSavingSettings,
    isSendingBroadcast,
    feedback,
    clearFeedback,
    isAddModalOpen,
    setIsAddModalOpen,
    isBroadcastModalOpen,
    setIsBroadcastModalOpen,
    handleSaveSettings,
    handleAddSubscriber,
    handleToggleSubscriberStatus,
    handleDeleteSubscriber,
    handleSendBroadcast,
    refreshAll,
  };
}
