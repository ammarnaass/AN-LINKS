"use client";

import React, { useState, useEffect } from "react";
import { Mail, Send, RefreshCw } from "lucide-react";
import { AppButton, ConfirmActionModal } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { AdminNewsletterStatsCards, AdminNewsletterStats } from "./AdminNewsletterStatsCards";
import { AdminSubscribersDirectory, AdminSubscriberItem } from "./AdminSubscribersDirectory";
import { AdminSystemBroadcastModal } from "./AdminSystemBroadcastModal";
import { AdminBroadcastHistoryTable, AdminBroadcastItem } from "./AdminBroadcastHistoryTable";

export function AdminNewsletterTab() {
  const { t, locale, direction } = useTranslation();
  const [stats, setStats] = useState<AdminNewsletterStats>({
    totalSubscribers: 0,
    activeSubscribers: 0,
    totalBroadcasts: 0,
    deliveryRate: 100,
  });
  const [subscribers, setSubscribers] = useState<AdminSubscriberItem[]>([]);
  const [broadcasts, setBroadcasts] = useState<AdminBroadcastItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMoreSubscribers, setHasMoreSubscribers] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchData = async (nextPage = 1, append = false) => {
    if (append) setIsLoadingMore(true);
    else setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/newsletter?page=${nextPage}&limit=50`);
      const json = await res.json();
      if (json.success) {
        if (json.stats) setStats(json.stats);
        if (json.subscribers) {
          setSubscribers((prev) => (append ? [...prev, ...json.subscribers] : json.subscribers));
        }
        if (json.broadcasts && !append) setBroadcasts(json.broadcasts);
        setPage(nextPage);
        setHasMoreSubscribers(Boolean(json.pagination?.hasMore));
      } else {
        setErrorMsg(json.error || t("admin.newsletter.loadError"));
      }
    } catch {
      setErrorMsg(t("admin.newsletter.connectError"));
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSendBroadcast = async (data: { subject: string; content: string; targetAudience: string }) => {
    setIsSending(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "broadcast", ...data }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        setMessage(json.message);
        setTimeout(() => setMessage(null), 4000);
        fetchData();
      } else {
        setErrorMsg(json.error || t("admin.newsletter.sendError"));
      }
    } catch {
      setErrorMsg(t("admin.newsletter.sendNetworkError"));
    } finally {
      setIsSending(false);
    }
  };

  const handleResumeBroadcast = async (b: AdminBroadcastItem) => {
    setIsSending(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "broadcast",
          subject: b.subject,
          content: b.content || b.subject,
          resumeBroadcastId: b.id,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        setMessage(json.message);
        setTimeout(() => setMessage(null), 4000);
        fetchData();
      } else {
        setErrorMsg(json.error || t("admin.newsletter.resumeError"));
      }
    } catch {
      setErrorMsg(t("admin.newsletter.resumeNetworkError"));
    } finally {
      setIsSending(false);
    }
  };

  const confirmDeleteSubscriber = async () => {
    if (!pendingDeleteId) return;
    setIsDeleting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete-subscriber", subscriberId: pendingDeleteId }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        setPendingDeleteId(null);
        fetchData();
      } else {
        setErrorMsg(json.error || t("admin.newsletter.deleteError"));
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const handleToggleStatus = async (subscriberId: string, currentStatus: string) => {
    setErrorMsg(null);
    const res = await fetch("/api/admin/newsletter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle-status", subscriberId, currentStatus }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.success) fetchData();
    else setErrorMsg(json.error || t("admin.newsletter.toggleError"));
  };

  return (
    <div className={`space-y-6 ${getFontClass(locale)}`} dir={direction}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-surface-container-low border border-outline-variant/30">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Mail className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-black text-on-surface">{t("admin.newsletter.title")}</h2>
            <p className="text-xs text-on-surface-variant mt-0.5">{t("admin.newsletter.subtitle")}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <AppButton variant="outline" size="sm" onClick={() => fetchData(1, false)} disabled={isLoading} leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />}>
            {t("admin.shell.refresh")}
          </AppButton>
          <AppButton variant="primary" size="sm" onClick={() => setIsModalOpen(true)} leftIcon={<Send className="w-3.5 h-3.5" />}>
            {t("admin.newsletter.sendCampaignBtn")}
          </AppButton>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-error/10 text-error border border-error/30 text-xs font-bold">{errorMsg}</div>
      )}

      {message && (
        <div className="p-3.5 rounded-2xl bg-emerald-950/30 text-emerald-400 border border-emerald-500/30 text-xs font-bold">{message}</div>
      )}

      <AdminNewsletterStatsCards stats={stats} />
      <AdminSubscribersDirectory
        subscribers={subscribers}
        onDelete={(id) => setPendingDeleteId(id)}
        onToggleStatus={handleToggleStatus}
        hasMore={hasMoreSubscribers}
        isLoadingMore={isLoadingMore}
        onLoadMore={() => fetchData(page + 1, true)}
      />
      <AdminBroadcastHistoryTable
        broadcasts={broadcasts}
        onResumeBroadcast={handleResumeBroadcast}
        isResuming={isSending}
      />

      <AdminSystemBroadcastModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onSend={handleSendBroadcast} isSending={isSending} />

      <ConfirmActionModal
        isOpen={Boolean(pendingDeleteId)}
        title={t("admin.newsletter.deleteConfirmTitle")}
        confirmLabel={t("common.delete")}
        isLoading={isDeleting}
        onClose={() => setPendingDeleteId(null)}
        onConfirm={confirmDeleteSubscriber}
      />
    </div>
  );
}
