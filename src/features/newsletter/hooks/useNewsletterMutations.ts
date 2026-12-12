"use client";

import { useState } from "react";
import type { NewsletterSettings, SubscriberItem, BroadcastPayload } from "../types/newsletter.types";
import * as service from "../services/newsletter.service";

interface NewsletterMutationsParams {
  settings: NewsletterSettings;
  setSettings: React.Dispatch<React.SetStateAction<NewsletterSettings>>;
  loadSubscribers: () => Promise<void>;
  loadBroadcasts: () => Promise<void>;
  setIsAddModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsBroadcastModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  showNotification: (type: "success" | "error", message: string) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}

/** Mutation actions for newsletter settings, subscribers, and email broadcasts. */
export function useNewsletterMutations({
  settings,
  setSettings,
  loadSubscribers,
  loadBroadcasts,
  setIsAddModalOpen,
  setIsBroadcastModalOpen,
  showNotification,
  t,
}: NewsletterMutationsParams) {
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [isSendingBroadcast, setIsSendingBroadcast] = useState(false);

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
    isSavingSettings,
    isSendingBroadcast,
    handleSaveSettings,
    handleAddSubscriber,
    handleToggleSubscriberStatus,
    handleDeleteSubscriber,
    handleSendBroadcast,
  };
}
