"use client";

import { useCallback, useEffect, useState } from "react";
import type { UserSessionDTO } from "@/features/auth";
import {
  fetchUserSessions,
  revokeOtherUserSessions,
  revokeUserSession,
} from "../services/settings-account.client";

/** Manage active security sessions list, single-device revocation & revoke-all-others dialog state. */
export function useSecuritySessions(t: (key: string) => string) {
  const [sessions, setSessions] = useState<UserSessionDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRevokingOthers, setIsRevokingOthers] = useState(false);
  const [confirmCurrentOpen, setConfirmCurrentOpen] = useState(false);
  const [confirmOthersOpen, setConfirmOthersOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const loadSessions = useCallback(() => {
    setIsLoading(true);
    fetchUserSessions()
      .then(({ ok, data }) => {
        if (!ok) {
          setFeedback({ type: "error", message: data.error || t("settings.sessionsLoadErr") });
          return;
        }
        if (data.sessions) setSessions(data.sessions);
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
      const { ok, data } = await revokeUserSession(s.id);
      if (ok) {
        setSessions((prev) => prev.filter((item) => item.id !== s.id));
        setFeedback({ type: "success", message: t("settings.sessionsRevokeSuccess") });
      } else {
        setFeedback({ type: "error", message: data.error || t("settings.sessionsRevokeErr") });
      }
    } catch {
      setFeedback({ type: "error", message: t("settings.sessionsRevokeErr") });
    }
  };

  const handleRevokeOthers = async () => {
    setIsRevokingOthers(true);
    try {
      const { ok, data } = await revokeOtherUserSessions();
      if (ok && data.success) {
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

  return {
    sessions, isLoading, isRevokingOthers, confirmCurrentOpen, setConfirmCurrentOpen,
    confirmOthersOpen, setConfirmOthersOpen, feedback, handleRevoke, handleRevokeOthers,
  };
}
