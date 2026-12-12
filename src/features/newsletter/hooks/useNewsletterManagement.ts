"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useTranslation } from "@/shared/i18n";
import type {
  NewsletterSettings,
  SubscriberItem,
  NewsletterStats,
  NewsletterBroadcastItem,
} from "../types/newsletter.types";
import * as service from "../services/newsletter.service";
import { useNewsletterMutations } from "./useNewsletterMutations";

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
  const [stats, setStats] = useState<NewsletterStats>({ total: 0, active: 0, unsubscribed: 0, thisMonth: 0 });
  const [subscribers, setSubscribers] = useState<SubscriberItem[]>([]);
  const [broadcasts, setBroadcasts] = useState<NewsletterBroadcastItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [isLoading, setIsLoading] = useState(true);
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
      if (seq === subRequestSeqRef.current) showNotification("error", t("newsletter.hookLoadSubsErr"));
    }
  }, [searchQuery, statusFilter, showNotification, t]);

  const loadBroadcasts = useCallback(async () => {
    setBroadcasts(await service.fetchBroadcasts());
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
    const timer = setTimeout(() => void loadSubscribers(), 250);
    return () => clearTimeout(timer);
  }, [loadSubscribers]);

  const mutations = useNewsletterMutations({
    settings,
    setSettings,
    loadSubscribers,
    loadBroadcasts,
    setIsAddModalOpen,
    setIsBroadcastModalOpen,
    showNotification,
    t,
  });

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
    feedback,
    clearFeedback,
    isAddModalOpen,
    setIsAddModalOpen,
    isBroadcastModalOpen,
    setIsBroadcastModalOpen,
    refreshAll,
    ...mutations,
  };
}
