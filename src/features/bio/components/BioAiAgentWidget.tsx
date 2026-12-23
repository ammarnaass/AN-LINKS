"use client";

import React from "react";
import { Bot, X } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { getAccentContrastTextClass } from "@/shared/i18n/utils/accent-contrast";
import { useBioAiAgent } from "../hooks/useBioAiAgent";
import { BioAiAgentChatWindow } from "./BioAiAgentChatWindow";

interface BioAiAgentWidgetProps {
  username: string;
  displayName: string;
  accentColor?: string | null;
  position?: "bottom-end" | "bottom-start";
}

export function BioAiAgentWidget({
  username,
  displayName,
  accentColor = "#6366f1",
  position = "bottom-end",
}: BioAiAgentWidgetProps) {
  const { direction, t } = useTranslation();
  const {
    isOpen,
    setIsOpen,
    inputMessage,
    setInputMessage,
    loading,
    messages,
    messagesEndRef,
    handleSend,
  } = useBioAiAgent(username, displayName);

  const quickChips = [t("bio.aiChips.book"), t("bio.aiChips.products"), t("bio.aiChips.about")];
  const ctaContrastClass = accentColor ? getAccentContrastTextClass(accentColor) : "bg-primary text-on-primary";

  return (
    <>
      <div className={`fixed bottom-5 ${position === "bottom-start" ? "start-5" : "end-5"} z-40`} dir={direction}>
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
