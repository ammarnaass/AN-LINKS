"use client";

import React from "react";
import { Mail, Send, RefreshCw } from "lucide-react";
import { AppButton, ConfirmActionModal } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { AdminNewsletterStatsCards } from "./AdminNewsletterStatsCards";
import { AdminSubscribersDirectory } from "./AdminSubscribersDirectory";
import { AdminSystemBroadcastModal } from "./AdminSystemBroadcastModal";
import { AdminBroadcastHistoryTable } from "./AdminBroadcastHistoryTable";
import { useAdminNewsletter } from "../../hooks/useAdminNewsletter";

export function AdminNewsletterTab() {
  const { t, locale, direction } = useTranslation();
  const s = useAdminNewsletter(t);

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
          <AppButton variant="outline" size="sm" onClick={() => s.fetchData(1, false)} disabled={s.isLoading} leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${s.isLoading ? "animate-spin" : ""}`} />}>
            {t("admin.shell.refresh")}
          </AppButton>
          <AppButton variant="primary" size="sm" onClick={() => s.setIsModalOpen(true)} leftIcon={<Send className="w-3.5 h-3.5" />}>
            {t("admin.newsletter.sendCampaignBtn")}
          </AppButton>
        </div>
      </div>

      {s.errorMsg && (
        <div className="p-3.5 rounded-2xl bg-error/10 text-error border border-error/30 text-xs font-bold">{s.errorMsg}</div>
      )}

      {s.message && (
        <div className="p-3.5 rounded-2xl bg-emerald-950/30 text-emerald-400 border border-emerald-500/30 text-xs font-bold">{s.message}</div>
      )}

      <AdminNewsletterStatsCards stats={s.stats} />
      <AdminSubscribersDirectory
        subscribers={s.subscribers}
        onDelete={(id) => s.setPendingDeleteId(id)}
        onToggleStatus={s.handleToggleStatus}
        hasMore={s.hasMoreSubscribers}
        isLoadingMore={s.isLoadingMore}
        onLoadMore={() => s.fetchData(s.page + 1, true)}
      />
      <AdminBroadcastHistoryTable
        broadcasts={s.broadcasts}
        onResumeBroadcast={s.handleResumeBroadcast}
        isResuming={s.isSending}
      />

      <AdminSystemBroadcastModal isOpen={s.isModalOpen} onClose={() => s.setIsModalOpen(false)} onSend={s.handleSendBroadcast} isSending={s.isSending} />

      <ConfirmActionModal
        isOpen={Boolean(s.pendingDeleteId)}
        title={t("admin.newsletter.deleteConfirmTitle")}
        confirmLabel={t("common.delete")}
        isLoading={s.isDeleting}
        onClose={() => s.setPendingDeleteId(null)}
        onConfirm={s.confirmDeleteSubscriber}
      />
    </div>
  );
}
