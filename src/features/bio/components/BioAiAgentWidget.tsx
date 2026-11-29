"use client";

import React, { useState, useRef, useEffect } from "react";
import { Bot, X, Send, Sparkles, ExternalLink, Calendar, ShoppingBag, Loader2 } from "lucide-react";
import { BioAgentMessage, BioAgentActionCard } from "@/features/ai/types/ai-bio-agent.types";

interface BioAiAgentWidgetProps {
  username: string;
  displayName: string;
  accentColor?: string | null;
}

interface ChatEntry extends BioAgentMessage {
  actions?: BioAgentActionCard[];
}

export function BioAiAgentWidget({
  username,
  displayName,
  accentColor = "#6366f1",
}: BioAiAgentWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [inputMessage, setInputMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>([
    {
      role: "assistant",
      content: `مرحباً بك! أنا المساعد الذكي الخاص بـ ${displayName}. كيف يمكنني مساعدتك في استكشاف الخدمات والمحتوى المتاح؟`,
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen]);

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend || inputMessage).trim();
    if (!text || loading) return;

    setInputMessage("");
    const userEntry: ChatEntry = { role: "user", content: text };
    const nextHistory = [...messages, userEntry].slice(-6).map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, userEntry]);
    setLoading(true);

    try {
      const res = await fetch(`/api/bio/${encodeURIComponent(username)}/ai-agent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history: nextHistory }),
      });
      const data = await res.json();
      if (data.success && data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: data.reply,
            actions: data.actions || [],
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: "عذراً، تعذر الرد حالياً. يرجى المحاولة لاحقاً." },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "حدث خطأ في الاتصال بالخادم." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating Action Button */}
      <div className="fixed bottom-5 left-5 z-40">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="p-3.5 rounded-full shadow-2xl transition-all duration-300 hover:scale-105 active:scale-95 flex items-center gap-2 cursor-pointer bg-primary text-on-primary border border-white/20"
          style={{ backgroundColor: accentColor || undefined }}
          aria-label="المساعد الذكي"
        >
          {isOpen ? <X className="w-5 h-5" /> : <Bot className="w-5 h-5 animate-bounce" />}
          {!isOpen && <span className="text-xs font-bold pl-1 hidden sm:inline">اسأل المساعد</span>}
        </button>
      </div>

      {/* Chat Window */}
      {isOpen && (
        <div className="fixed bottom-20 left-4 sm:left-6 z-40 w-[calc(100vw-2rem)] sm:w-96 max-h-[520px] h-[500px] rounded-3xl bg-surface-container border border-outline-variant/30 shadow-2xl flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-5 duration-300">
          {/* Header */}
          <div className="p-4 border-b border-outline-variant/20 flex items-center justify-between bg-surface-container-high/80 backdrop-blur-md">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-primary/20 text-primary flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-on-surface">المساعد الذكي</h4>
                <p className="text-[10px] text-on-surface-variant">مساعد {displayName} التفاعلي</p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1.5 rounded-xl hover:bg-surface-container text-on-surface-variant hover:text-on-surface"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Suggestions */}
          <div className="p-2 border-b border-outline-variant/15 flex gap-1.5 overflow-x-auto bg-surface-container-low/50">
            {["احجز استشارة", "المنتجات الرقمية", "نبذة عنك"].map((chip) => (
              <button
                key={chip}
                onClick={() => handleSend(chip)}
                disabled={loading}
                className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-surface-container-high border border-outline-variant/30 hover:border-primary/50 text-on-surface whitespace-nowrap transition-all"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`p-3 rounded-2xl max-w-[85%] leading-relaxed ${
                    m.role === "user"
                      ? "bg-primary text-on-primary rounded-br-sm"
                      : "bg-surface-container-high text-on-surface border border-outline-variant/20 rounded-bl-sm"
                  }`}
                >
                  {m.content}
                </div>

                {/* Render Action Cards */}
                {m.actions && m.actions.length > 0 && (
                  <div className="w-full mt-2 space-y-2">
                    {m.actions.map((act) => (
                      <a
                        key={act.id}
                        href={act.url || `#${act.id}`}
                        target={act.url?.startsWith("http") ? "_blank" : undefined}
                        rel={act.url?.startsWith("http") ? "noreferrer" : undefined}
                        className="block p-3 rounded-xl bg-surface-container-lowest border border-primary/30 hover:border-primary transition-all text-on-surface shadow-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {act.type === "APPOINTMENT" && <Calendar className="w-4 h-4 text-primary" />}
                            {act.type === "PRODUCT" && <ShoppingBag className="w-4 h-4 text-amber-500" />}
                            {act.type === "LINK" && <ExternalLink className="w-4 h-4 text-blue-500" />}
                            <span className="font-bold">{act.title}</span>
                          </div>
                          {typeof act.price === "number" && (
                            <span className="font-mono font-black text-primary text-[11px]">
                              {act.price} {act.currency || "SAR"}
                            </span>
                          )}
                        </div>
                        {act.subtitle && (
                          <p className="text-[10px] text-on-surface-variant mt-1">{act.subtitle}</p>
                        )}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-1.5 text-on-surface-variant text-[11px] p-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                <span>المساعد يكتب...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-2.5 border-t border-outline-variant/20 bg-surface-container-high/80 flex items-center gap-2"
          >
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder="اكتب سؤالك هنا..."
              className="flex-1 bg-surface-container-low px-3 py-2 rounded-xl text-xs text-on-surface placeholder:text-on-surface-variant/50 border border-outline-variant/30 focus:outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={loading || !inputMessage.trim()}
              className="p-2 rounded-xl bg-primary text-on-primary disabled:opacity-40 hover:bg-primary/90 transition-all cursor-pointer"
            >
              <Send className="w-4 h-4 rtl:rotate-180" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
