"use client";

import { useState, useEffect } from "react";
import { useTranslation } from "@/shared/i18n";
import {
  changeAccountPassword,
  fetchTwoFactorStatus,
  setupTwoFactorAuth,
  verifyTwoFactorAuth,
  disableTwoFactorAuth,
} from "../services/settings.client";

export function useSettingsSecurity() {
  const { t } = useTranslation();
  const [is2FAEnabled, setIs2FAEnabled] = useState(false);
  const [hasPassword, setHasPassword] = useState(true);
  const [is2FALoading, setIs2FALoading] = useState(true);
  const [isStartingSetup, setIsStartingSetup] = useState(false);
  const [passwordState, setPasswordState] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [isSubmittingPassword, setIsSubmittingPassword] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [twoFactorFeedback, setTwoFactorFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [setupData, setSetupData] = useState<{
    qrCodeDataUrl: string;
    secret: string;
    backupCodes: string[];
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    fetchTwoFactorStatus()
      .then((res) => {
        if (mounted && res.data) {
          setIs2FAEnabled(res.data.isEnabled);
          if (typeof res.data.hasPassword === "boolean") {
            setHasPassword(res.data.hasPassword);
          }
        }
      })
      .catch(() => {
        if (mounted) {
          setTwoFactorFeedback({ type: "error", text: t("settings.security2faStatusErr") });
        }
      })
      .finally(() => {
        if (mounted) setIs2FALoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [t]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingPassword(true);
    setStatusMessage(null);
    try {
      await changeAccountPassword(
        passwordState.currentPassword,
        passwordState.newPassword,
        passwordState.confirmPassword
      );
      setStatusMessage({ type: "success", text: t("settings.securityPassUpdated") });
      setPasswordState({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t("settings.securityPassFailed");
      setStatusMessage({ type: "error", text: msg });
    } finally {
      setIsSubmittingPassword(false);
    }
  };

  const start2FASetup = async () => {
    if (isStartingSetup) return;
    setIsStartingSetup(true);
    setTwoFactorFeedback(null);
    try {
      const data = await setupTwoFactorAuth();
      setSetupData(data);
      setIsModalOpen(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t("settings.security2faSetupErr");
      setTwoFactorFeedback({ type: "error", text: msg });
    } finally {
      setIsStartingSetup(false);
    }
  };

  const confirm2FA = async (token: string) => {
    await verifyTwoFactorAuth(token);
    setIs2FAEnabled(true);
    setIsModalOpen(false);
    setSetupData(null);
    setTwoFactorFeedback({ type: "success", text: t("settings.security2faEnabledSuccess") });
  };

  const disable2FA = async (password: string) => {
    await disableTwoFactorAuth(password);
    setIs2FAEnabled(false);
    setTwoFactorFeedback({ type: "success", text: t("settings.security2faDisabledSuccess") });
  };

  return {
    is2FAEnabled,
    hasPassword,
    is2FALoading,
    isStartingSetup,
    passwordState,
    setPasswordState,
    isSubmittingPassword,
    statusMessage,
    twoFactorFeedback,
    handlePasswordSubmit,
    isModalOpen,
    setIsModalOpen,
    setupData,
    start2FASetup,
    confirm2FA,
    disable2FA,
  };
}
