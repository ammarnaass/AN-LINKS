"use client";

import React, { useState, useRef, useEffect } from "react";
import { Bot, X } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { getAccentContrastTextClass } from "@/shared/i18n/utils/accent-contrast";
import { sendBioAiAgentMessage } from "../services/bio-engagement.client";
import { BioAiAgentChatWindow, type BioAgentChatEntry } from "./BioAiAgentChatWindow";

interface BioAiAgentWidgetProps {
  username: string;
  displayName: string;
  accentColor?: string | null;
}

export function BioAiAgentWidget({ username, displayName, accentColor = "#6366f1" }: BioAiAgentWidgetProps) {
  const { locale, direction, t } = useTranslation();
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

  const quickChips = [t("bio.aiChips.book"), t("bio.aiChips.products"), t("bio.aiChips.about")];
  const ctaContrastClass = accentColor ? getAccentContrastTextClass(accentColor) : "bg-primary text-on-primary";

  return (
    <>
      <div className="fixed bottom-5 end-5 z-40" dir={direction}>
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={`p-3.5 rounded-full shadow-2xl transition-all duration-300 hover:scale-105 active:scale-95 flex items-center gap-2 cursor-pointer border border-outline-variant/30 ${ctaContrastClass}`}
          style={{ backgroundColor: accentColor || undefined }}
          aria-label={t("bio.aiButtonAria")}
        >
          {isOpen ? <X className="w-5 h-5" /> : <Bot className="w-5 h-5 animate-bounce" />}
          {!isOpen && <span className="text-xs font-bold ps-1 hidden sm:inline">{t("bio.aiAskCta")}</span>}
        </button>
      </div>

      {isOpen && (
        <BioAiAgentChatWindow
          displayName={displayName}
          quickChips={quickChips}
          messages={messages}
          loading={loading}
          inputMessage={inputMessage}
          messagesEndRef={messagesEndRef}
          onClose={() => setIsOpen(false)}
          onInputChange={setInputMessage}
          onSend={handleSend}
        />
      )}
    </>
  );
}
