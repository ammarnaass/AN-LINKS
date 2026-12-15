"use client";

import { useEffect, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import {
  fetchWebPushSubscriptionStatus,
  saveWebPushSubscription,
} from "../services/notifications.client";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const out = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) out[i] = rawData.charCodeAt(i);
  return out;
}

/** Handles Web Push permission checking, VAPID registration, and banner visibility. */
export function useWebPushOptIn() {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const [vapidKey, setVapidKey] = useState<string | null>(null);
  const [enabling, setEnabling] = useState(false);
  const [enabledDone, setEnabledDone] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator)) return;
    if (Notification.permission === "denied") return;
    if (localStorage.getItem("anlinks_push_dismissed") === "1") return;

    fetchWebPushSubscriptionStatus()
      .then(({ ok, data }) => {
        if (ok && data.success && data.vapidPublicKey && !data.hasSubscription) {
          setVapidKey(data.vapidPublicKey);
          setVisible(true);
        }
      })
      .catch(() => {});
  }, []);

  const handleEnable = async () => {
    if (!vapidKey) return;
    setEnabling(true);
    setPushError(null);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setPushError(t("dashboard.pushGrantedError"));
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const appServerKey = urlBase64ToUint8Array(vapidKey);
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey.buffer as ArrayBuffer,
      });
      const json = sub.toJSON();
      const { ok, data } = await saveWebPushSubscription(json.endpoint, json.keys);
      if (!ok || !data.success) {
        setPushError(data.error || t("dashboard.pushSaveError"));
        return;
      }
      setEnabledDone(true);
      setTimeout(() => setVisible(false), 2000);
    } catch {
      setPushError(t("dashboard.pushEnableError"));
    } finally {
      setEnabling(false);
    }
  };

  const dismiss = () => {
    try {
      localStorage.setItem("anlinks_push_dismissed", "1");
    } catch {
      // ignore storage errors
    }
    setVisible(false);
  };

  return {
    visible,
    dismiss,
    enabling,
    enabledDone,
    pushError,
    handleEnable,
  };
}
