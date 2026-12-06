"use client";

import React, { useState } from "react";
import { HelpCircle, CheckCircle2, XCircle } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { LessonQuizItem } from "../types/courses.types";

export function LessonQuizPanel({
  quiz,
  onPassed,
}: {
  quiz: LessonQuizItem;
  onPassed?: () => void;
}) {
  const { direction, t } = useTranslation();
  const [selected, setSelected] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);

  if (!quiz?.question || !Array.isArray(quiz.options) || quiz.options.length < 2) {
    return null;
  }

  const isCorrect = submitted && selected === quiz.correctIndex;

  function handleCheck() {
    if (selected === null) return;
    setSubmitted(true);
    if (selected === quiz.correctIndex) {
      onPassed?.();
    }
  }

  return (
    <div className="p-4 rounded-2xl bg-surface-container border border-primary/25 space-y-3" dir={direction}>
      <div className="flex items-center gap-2 text-xs font-bold text-primary">
        <HelpCircle className="w-4 h-4" />
        <span>{t("portals.courses.quizHeader")}</span>
      </div>
      <p className="text-xs font-bold text-on-surface">{quiz.question}</p>
      <div className="space-y-1.5">
        {quiz.options.map((opt, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => {
              setSelected(idx);
              setSubmitted(false);
            }}
            className={`w-full text-start px-3 py-2 rounded-xl text-xs border transition cursor-pointer ${
              selected === idx
                ? "border-primary bg-primary/15 text-on-surface font-bold"
                : "border-outline-variant/30 bg-surface-container-low text-on-surface-variant"
            }`}
          >
            {opt}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleCheck}
          disabled={selected === null}
          className="px-4 py-1.5 rounded-xl bg-primary text-on-primary text-xs font-bold disabled:opacity-50 cursor-pointer"
        >
          {t("portals.courses.quizCheck")}
        </button>
        {submitted && (
          <span className={`text-xs font-bold flex items-center gap-1 ${isCorrect ? "text-emerald-400" : "text-rose-400"}`}>
            {isCorrect ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
            {isCorrect ? t("portals.courses.quizCorrect") : t("portals.courses.quizWrong")}
          </span>
        )}
      </div>
    </div>
  );
}
