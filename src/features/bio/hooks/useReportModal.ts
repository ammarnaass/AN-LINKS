"use client";

import { useCallback, useState } from "react";
import { useEscapeKey } from "../utils/modal-a11y";
import { submitProfileReport } from "../services/bio-engagement.client";

/** Manage open/close state, Escape dismissal, and report submission for ReportModal. */
export function useReportModal(params: {
  username: string;
  controlledIsOpen?: boolean;
  onClose?: () => void;
  t: (key: string) => string;
}) {
  const { username, controlledIsOpen, onClose, t } = params;
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const [reason, setReason] = useState("phishing");
  const [details, setDetails] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const isControlled = controlledIsOpen !== undefined;
  const isOpen = isControlled ? controlledIsOpen : internalIsOpen;

  const handleClose = useCallback(() => {
    if (isControlled && onClose) {
      onClose();
    } else {
      setInternalIsOpen(false);
    }
  }, [isControlled, onClose]);

  useEscapeKey(isOpen, handleClose);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setStatusMessage(null);
    try {
      const { ok, data } = await submitProfileReport({ username, reason, details });
      if (ok) {
        setStatusMessage({ type: "success", text: data.message || "" });
        setTimeout(() => {
          handleClose();
          setStatusMessage(null);
          setDetails("");
        }, 2000);
      } else {
        setStatusMessage({ type: "error", text: data.error || t("bio.reportFailed") });
      }
    } catch {
      setStatusMessage({ type: "error", text: t("bio.reportNetworkError") });
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    isControlled,
    isOpen,
    openModal: () => setInternalIsOpen(true),
    reason,
    setReason,
    details,
    setDetails,
    isSubmitting,
    statusMessage,
    handleClose,
    handleSubmit,
  };
}
