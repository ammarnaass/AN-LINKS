"use client";

import React, { useState, useEffect } from "react";
import { Mail, Send, RefreshCw } from "lucide-react";
import { AppButton } from "@/shared/ui";
import { AdminNewsletterStatsCards, AdminNewsletterStats } from "./AdminNewsletterStatsCards";
import { AdminSubscribersDirectory, AdminSubscriberItem } from "./AdminSubscribersDirectory";
import { AdminSystemBroadcastModal } from "./AdminSystemBroadcastModal";
import { AdminBroadcastHistoryTable, AdminBroadcastItem } from "./AdminBroadcastHistoryTable";

export function AdminNewsletterTab() {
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
        setErrorMsg(json.error || "تعذر تحميل بيانات النشرة البريدية");
      }
    } catch {
      setErrorMsg("تعذر الاتصال بالخادم");
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  };

  useEffect(() => {
    fetchData();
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
        setErrorMsg(json.error || "تعذر إرسال الحملة البريدية");
      }
    } catch {
      setErrorMsg("تعذر الاتصال بالخادم أثناء إرسال الحملة");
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
        setErrorMsg(json.error || "تعذر استئناف الحملة البريدية");
      }
    } catch {
      setErrorMsg("تعذر الاتصال بالخادم أثناء الاستئناف");
    } finally {
      setIsSending(false);
    }
  };

  const handleDeleteSubscriber = async (subscriberId: string) => {
    if (!confirm("هل أنت متأكد من حذف هذا المشترك نهائياً؟")) return;
    setErrorMsg(null);
    const res = await fetch("/api/admin/newsletter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete-subscriber", subscriberId }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.success) fetchData();
    else setErrorMsg(json.error || "تعذر حذف المشترك");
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
    else setErrorMsg(json.error || "تعذر تغيير حالة المشترك");
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-surface-container-low border border-outline-variant/30">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Mail className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-black text-on-surface">نظام إدارة النشرة البريدية وحملات المنصة</h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              مراقبة وإدارة مشتركي كافة صناع المحتوى وإرسال حملات مركزية للمنصة
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <AppButton variant="outline" size="sm" onClick={() => fetchData(1, false)} disabled={isLoading} leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />}>
            تحديث
          </AppButton>
          <AppButton variant="primary" size="sm" onClick={() => setIsModalOpen(true)} leftIcon={<Send className="w-3.5 h-3.5" />}>
            إرسال حملة مركزية
          </AppButton>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-error/10 text-error border border-error/30 text-xs font-bold">
          {errorMsg}
        </div>
      )}

      {message && (
        <div className="p-3.5 rounded-2xl bg-emerald-950/30 text-emerald-400 border border-emerald-500/30 text-xs font-bold">
          {message}
        </div>
      )}

      <AdminNewsletterStatsCards stats={stats} />
      <AdminSubscribersDirectory
        subscribers={subscribers}
        onDelete={handleDeleteSubscriber}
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
    </div>
  );
}
