"use client";

import { useEffect, useState } from "react";
import type { AdminNewsletterStats } from "../components/newsletter/AdminNewsletterStatsCards";
import type { AdminSubscriberItem } from "../components/newsletter/AdminSubscribersDirectory";
import type { AdminBroadcastItem } from "../components/newsletter/AdminBroadcastHistoryTable";
import { fetchAdminNewsletterData, postAdminNewsletterAction } from "../services/admin-content.client";

/** Manage admin newsletter stats, subscriber pagination, broadcast delivery & status actions. */
export function useAdminNewsletter(t: (key: string) => string) {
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
      const { data: json } = await fetchAdminNewsletterData(nextPage);
      if (json.success) {
        if (json.stats) setStats(json.stats as AdminNewsletterStats);
        if (json.subscribers) {
          const rows = json.subscribers as AdminSubscriberItem[];
          setSubscribers((prev) => (append ? [...prev, ...rows] : rows));
        }
        if (json.broadcasts && !append) setBroadcasts(json.broadcasts as AdminBroadcastItem[]);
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
      const { ok, data: json } = await postAdminNewsletterAction({ action: "broadcast", ...data });
      if (ok && json.success) {
        setMessage(json.message || null);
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
      const { ok, data: json } = await postAdminNewsletterAction({
        action: "broadcast",
        subject: b.subject,
        content: b.content || b.subject,
        resumeBroadcastId: b.id,
      });
      if (ok && json.success) {
        setMessage(json.message || null);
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
      const { ok, data: json } = await postAdminNewsletterAction({
        action: "delete-subscriber",
        subscriberId: pendingDeleteId,
      });
      if (ok && json.success) {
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
    const { ok, data: json } = await postAdminNewsletterAction({
      action: "toggle-status",
      subscriberId,
      currentStatus,
    });
    if (ok && json.success) fetchData();
    else setErrorMsg(json.error || t("admin.newsletter.toggleError"));
  };

  return {
    stats, subscribers, broadcasts, page, hasMoreSubscribers, isLoadingMore, isLoading,
    isModalOpen, setIsModalOpen, isSending, pendingDeleteId, setPendingDeleteId,
    isDeleting, message, errorMsg, fetchData, handleSendBroadcast,
    handleResumeBroadcast, confirmDeleteSubscriber, handleToggleStatus,
  };
}
