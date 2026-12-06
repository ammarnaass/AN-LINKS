"use client";

import React, { useState, useEffect, useCallback } from "react";
import { signOut } from "next-auth/react";
import { Laptop, Smartphone, Tablet, LogOut, ShieldAlert } from "lucide-react";
import { toIntlLocale, useTranslation } from "@/shared/i18n";
import { ConfirmActionModal } from "@/shared/ui";
import { UserSessionDTO } from "@/features/auth/types/session.types";

export function SecuritySessionsList() {
  const { t, locale } = useTranslation();
  const [sessions, setSessions] = useState<UserSessionDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRevokingOthers, setIsRevokingOthers] = useState(false);
  const [confirmCurrentOpen, setConfirmCurrentOpen] = useState(false);
  const [confirmOthersOpen, setConfirmOthersOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const loadSessions = useCallback(() => {
    setIsLoading(true);
    fetch("/api/auth/sessions")
      .then(async (r) => {
        const data = await r.json().catch(() => null);
        if (!r.ok) {
          setFeedback({ type: "error", message: data?.error || t("settings.sessionsLoadErr") });
          return;
        }
        if (data?.sessions) setSessions(data.sessions);
      })
      .catch(() => setFeedback({ type: "error", message: t("settings.sessionsNetworkErr") }))
      .finally(() => setIsLoading(false));
  }, [t]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handleRevoke = async (s: UserSessionDTO) => {
    if (s.isCurrent) {
      setConfirmCurrentOpen(true);
      return;
    }
    try {
      const res = await fetch(`/api/auth/sessions/${s.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        setSessions((prev) => prev.filter((item) => item.id !== s.id));
        setFeedback({ type: "success", message: t("settings.sessionsRevokeSuccess") });
      } else {
        setFeedback({ type: "error", message: data?.error || t("settings.sessionsRevokeErr") });
      }
    } catch {
      setFeedback({ type: "error", message: t("settings.sessionsRevokeErr") });
    }
  };

  const handleRevokeOthers = async () => {
    setIsRevokingOthers(true);
    try {
      const res = await fetch("/api/auth/sessions/revoke-others", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setFeedback({ type: "success", message: data.message || t("settings.sessionsRevokeOthersSuccess") });
        setConfirmOthersOpen(false);
        loadSessions();
      } else {
        setFeedback({ type: "error", message: data.error || t("settings.sessionsRevokeOthersErr") });
      }
    } catch {
      setFeedback({ type: "error", message: t("settings.aiSaveNetworkErr") });
    } finally {
      setIsRevokingOthers(false);
    }
  };

  const getDeviceIcon = (deviceType: string) => {
    if (deviceType === "mobile") return <Smartphone className="w-5 h-5 text-tertiary" />;
    if (deviceType === "tablet") return <Tablet className="w-5 h-5 text-secondary" />;
    return <Laptop className="w-5 h-5 text-primary" />;
  };

  const otherSessionsCount = sessions.filter((s) => !s.isCurrent).length;
  const intlLocale = toIntlLocale(locale);

  return (
    <div className="bg-surface-container-low rounded-2xl p-6 lg:p-8 space-y-4 shadow-xl border border-outline-variant/30">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline-variant/20 pb-4">
        <div>
          <h3 className="font-bold text-on-surface text-base">{t("settings.sessionsTitle")}</h3>
          <p className="text-xs text-on-surface-variant">{t("settings.sessionsSubtitle")}</p>
        </div>

        {otherSessionsCount > 0 && (
          <button
            type="button"
            onClick={() => setConfirmOthersOpen(true)}
            disabled={isRevokingOthers}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-error/30 bg-error/10 hover:bg-error/20 text-error text-xs font-bold transition-all disabled:opacity-50 cursor-pointer"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>
              {isRevokingOthers
                ? t("settings.sessionsRevoking")
                : t("settings.sessionsRevokeOthersBtn", { count: otherSessionsCount })}
            </span>
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold ${
            feedback.type === "success"
              ? "bg-primary/10 text-primary border border-primary/20"
              : "bg-error/10 text-error border border-error/20"
          }`}
        >
          {feedback.message}
        </div>
      )}

      {isLoading ? (
        <div className="py-6 text-center text-xs text-on-surface-variant">{t("settings.sessionsLoading")}</div>
      ) : sessions.length === 0 ? (
        <div className="py-6 text-center text-xs text-on-surface-variant">{t("settings.sessionsEmpty")}</div>
      ) : (
        <div className="space-y-3">
          {sessions.map((s) => (
            <div
              key={s.id}
              className={`flex items-center justify-between p-3.5 rounded-xl border text-xs transition-colors ${
                s.isCurrent ? "bg-primary/5 border-primary/25" : "bg-surface-container border-outline-variant/20"
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-surface-container-high">{getDeviceIcon(s.deviceType)}</div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-on-surface">
                      {s.browser} • {s.os}
                    </span>
                    {s.isCurrent && (
                      <span className="px-2 py-0.5 rounded-full bg-primary/20 text-primary text-[10px] font-bold">
                        {t("settings.sessionsCurrentBadge")}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-on-surface-variant mt-0.5">
                    {s.ipAddress || "127.0.0.1"} • {t("settings.sessionsLastActive")}{" "}
                    {new Date(s.lastActive).toLocaleString(intlLocale)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleRevoke(s)}
                className="p-2 rounded-lg text-error hover:bg-error/10 transition"
                title={s.isCurrent ? t("settings.sessionsLogoutThis") : t("settings.sessionsRevokeThis")}
                aria-label={s.isCurrent ? t("settings.sessionsLogoutThis") : t("settings.sessionsRevokeThis")}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <ConfirmActionModal
        isOpen={confirmCurrentOpen}
        title={t("settings.sessionsRevokeCurrentConfirmTitle")}
        description={t("settings.sessionsRevokeCurrentConfirmDesc")}
        confirmLabel={t("settings.sessionsLogoutThis")}
        onClose={() => setConfirmCurrentOpen(false)}
        onConfirm={() => {
          setConfirmCurrentOpen(false);
          void signOut({ callbackUrl: "/login" });
        }}
      />

      <ConfirmActionModal
        isOpen={confirmOthersOpen}
        title={t("settings.sessionsRevokeOthersConfirmTitle")}
        description={t("settings.sessionsRevokeOthersConfirmDesc")}
        confirmLabel={t("common.confirm")}
        isLoading={isRevokingOthers}
        onClose={() => setConfirmOthersOpen(false)}
        onConfirm={handleRevokeOthers}
      />
    </div>
  );
}
