"use client";

import React, { useEffect, useState } from "react";
import { Bell, X, CheckCircle2 } from "lucide-react";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const out = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) out[i] = rawData.charCodeAt(i);
  return out;
}

export function WebPushOptInBanner() {
  const [visible, setVisible] = useState(false);
  const [vapidKey, setVapidKey] = useState<string | null>(null);
  const [enabling, setEnabling] = useState(false);
  const [enabledDone, setEnabledDone] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator)) return;
    if (Notification.permission === "denied") return;
    if (localStorage.getItem("anlinks_push_dismissed") === "1") return;

    fetch("/api/notifications/push/subscribe")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.success && d.vapidPublicKey && !d.hasSubscription) {
          setVapidKey(d.vapidPublicKey);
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
        setPushError("تم رفض إذن الإشعارات من المتصفح.");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const appServerKey = urlBase64ToUint8Array(vapidKey);
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey.buffer as ArrayBuffer,
      });
      const json = sub.toJSON();
      const res = await fetch("/api/notifications/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setPushError(data?.error || "تعذر حفظ اشتراك الإشعارات على الخادم.");
        return;
      }
      setEnabledDone(true);
      setTimeout(() => setVisible(false), 2000);
    } catch {
      setPushError("تعذر تفعيل إشعارات المتصفح على هذا الجهاز.");
    } finally {
      setEnabling(false);
    }
  };

  if (!visible) return null;

  return (
    <div className="mb-4 p-3.5 rounded-2xl bg-primary/10 border border-primary/25 flex flex-wrap items-center justify-between gap-3 text-xs">
      <div className="space-y-1">
        <div className="flex items-center gap-2.5">
          {enabledDone ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Bell className="w-4 h-4 text-primary" />}
          <span className="font-bold text-on-surface">
            {enabledDone
              ? "تم تفعيل تنبيهات المبيعات والحجوزات على جهازك بنجاح!"
              : "فعّل تنبيهات الجوال اللحظية لتصلك إشعارات المبيعات والحجوزات والعمولات فوراً"}
          </span>
        </div>
        {pushError && <p className="text-[11px] font-semibold text-error">{pushError}</p>}
      </div>
      {!enabledDone && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={enabling}
            onClick={handleEnable}
            className="px-3.5 py-1.5 rounded-xl bg-primary text-on-primary font-bold cursor-pointer"
          >
            {enabling ? "جارٍ التفعيل..." : "تفعيل الإشعارات"}
          </button>
          <button
            type="button"
            onClick={() => {
              localStorage.setItem("anlinks_push_dismissed", "1");
              setVisible(false);
            }}
            className="p-1 text-on-surface-variant hover:text-on-surface"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
