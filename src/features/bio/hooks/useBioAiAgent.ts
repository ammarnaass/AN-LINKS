"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import type { BioAgentChatEntry } from "../types/bio.types";
import { sendBioAiAgentMessage } from "../services/bio-engagement.client";

/** Manages Bio AI assistant chat open state, history, and message sending. */
export function useBioAiAgent(username: string, displayName: string) {
  const { locale, t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [inputMessage, setInputMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<BioAgentChatEntry[]>(() => [
    { role: "assistant", content: t("bio.aiWelcome", { name: displayName }) },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0]?.role === "assistant"
        ? [{ role: "assistant", content: t("bio.aiWelcome", { name: displayName }) }]
        : prev
    );
  }, [locale, displayName, t]);

  useEffect(() => {
    if (isOpen) messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isOpen]);

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend || inputMessage).trim();
    if (!text || loading) return;

    setInputMessage("");
    const userEntry: BioAgentChatEntry = { role: "user", content: text };
    const nextHistory = [...messages, userEntry].slice(-6).map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, userEntry]);
    setLoading(true);

    try {
      const { data } = await sendBioAiAgentMessage(username, text, nextHistory);
      if (data.success && data.reply) {
        setMessages((prev) => [...prev, { role: "assistant", content: data.reply!, actions: data.actions || [] }]);
      } else {
        setMessages((prev) => [...prev, { role: "assistant", content: t("bio.aiReplyFallback") }]);
      }
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", content: t("bio.aiServerError") }]);
    } finally {
      setLoading(false);
    }
  };

  return {
    isOpen,
    setIsOpen,
    inputMessage,
    setInputMessage,
    loading,
    messages,
    messagesEndRef,
    handleSend,
  };
}
