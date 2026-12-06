"use client";

import React from "react";
import { Send, CheckCircle2, Play } from "lucide-react";
import { AppCard, AppBadge } from "@/shared/ui";
import { toIntlLocale, useTranslation } from "@/shared/i18n";

export interface AdminBroadcastItem {
  id: string;
  subject: string;
  content?: string;
  sentCount: number;
  status: string;
  createdAt: string;
}

export function AdminBroadcastHistoryTable({
  broadcasts,
  onResumeBroadcast,
  isResuming,
}: {
  broadcasts: AdminBroadcastItem[];
  onResumeBroadcast?: (broadcast: AdminBroadcastItem) => void;
  isResuming?: boolean;
}) {
  const { t, locale } = useTranslation();
  const intlLocale = toIntlLocale(locale);

  return (
    <AppCard className="p-6 space-y-4 border-outline-variant/30 bg-surface-container-low">
      <div className="border-b border-outline-variant/20 pb-3 flex items-center justify-between">
        <h3 className="text-sm font-bold text-on-surface flex items-center gap-2">
          <Send className="w-4 h-4 text-primary" />
          <span>{t("admin.newsletter.histTitle")}</span>
        </h3>
        <span className="text-xs text-on-surface-variant">
          {t("admin.newsletter.histCount").replace("{count}", String(broadcasts.length))}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-start text-xs">
          <thead>
            <tr className="border-b border-outline-variant/20 text-on-surface-variant">
              <th className="py-2.5 px-3">{t("admin.newsletter.histColSubject")}</th>
              <th className="py-2.5 px-3">{t("admin.newsletter.histColRecipients")}</th>
              <th className="py-2.5 px-3">{t("admin.newsletter.histColDate")}</th>
              <th className="py-2.5 px-3">{t("admin.newsletter.histColStatus")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/10 text-on-surface">
            {broadcasts.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-6 text-center text-on-surface-variant">
                  {t("admin.newsletter.histEmpty")}
                </td>
              </tr>
            ) : (
              broadcasts.map((b) => (
                <tr key={b.id} className="hover:bg-surface-container/50">
                  <td className="py-2 px-3 font-semibold">{b.subject}</td>
                  <td className="py-2 px-3 font-mono text-primary">
                    {t("admin.newsletter.histRecipientCount").replace("{count}", String(b.sentCount))}
                  </td>
                  <td className="py-2 px-3 text-on-surface-variant font-mono">
                    {new Date(b.createdAt).toLocaleDateString(intlLocale, {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td className="py-2 px-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <AppBadge
                        variant={
                          b.status === "FAILED" ? "error" : b.status === "PARTIAL" ? "warning" : "success"
                        }
                      >
                        <CheckCircle2 className="w-3 h-3 me-1 inline" />
                        <span>
                          {b.status === "FAILED"
                            ? t("admin.newsletter.histFailed")
                            : b.status === "PARTIAL"
                              ? t("admin.newsletter.histPartial")
                              : t("admin.newsletter.histSent")}
                        </span>
                      </AppBadge>
                      {b.status === "PARTIAL" && onResumeBroadcast && (
                        <button
                          type="button"
                          disabled={isResuming}
                          onClick={() => onResumeBroadcast(b)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-primary/15 text-primary hover:bg-primary/25 font-bold text-[11px] cursor-pointer disabled:opacity-50"
                        >
                          <Play className="w-3 h-3" />
                          <span>{t("admin.newsletter.histResume")}</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </AppCard>
  );
}
