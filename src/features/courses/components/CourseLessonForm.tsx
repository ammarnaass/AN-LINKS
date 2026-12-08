"use client";

import React from "react";
import { Video } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { CourseModuleDTO } from "../types/courses.types";

interface CourseLessonFormProps {
  modules: CourseModuleDTO[];
  selectedModId: string;
  setSelectedModId: (id: string) => void;
  lessonTitle: string;
  setLessonTitle: (v: string) => void;
  videoUrl: string;
  setVideoUrl: (v: string) => void;
  isFreePreview: boolean;
  setIsFreePreview: (v: boolean) => void;
  quizQuestion: string;
  setQuizQuestion: (v: string) => void;
  quizOptionsText: string;
  setQuizOptionsText: (v: string) => void;
  quizCorrectIndex: number;
  setQuizCorrectIndex: (v: number) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function CourseLessonForm({
  modules,
  selectedModId,
  setSelectedModId,
  lessonTitle,
  setLessonTitle,
  videoUrl,
  setVideoUrl,
  isFreePreview,
  setIsFreePreview,
  quizQuestion,
  setQuizQuestion,
  quizOptionsText,
  setQuizOptionsText,
  quizCorrectIndex,
  setQuizCorrectIndex,
  onSubmit,
}: CourseLessonFormProps) {
  const { t } = useTranslation();
  const parsedQuizOpts = quizOptionsText.split(/[،,]/).map((s) => s.trim()).filter(Boolean);
  const selectableQuizOpts = parsedQuizOpts.length > 0 ? parsedQuizOpts : ["1", "2", "3", "4"];

  return (
    <form onSubmit={onSubmit} className="p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-2.5 text-xs">
      <div className="font-bold text-on-surface flex items-center gap-1.5">
        <Video className="w-3.5 h-3.5 text-primary" />
        <span>{t("courses.addLessonTitle")}</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <select
          aria-label={t("courses.addLessonTitle")}
          value={selectedModId}
          onChange={(e) => setSelectedModId(e.target.value)}
          className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface"
        >
          {modules.map((m) => (
            <option key={m.id} value={m.id}>{m.title}</option>
          ))}
        </select>
        <input
          type="text"
          required
          aria-label={t("courses.lessonTitlePlaceholder")}
          value={lessonTitle}
          onChange={(e) => setLessonTitle(e.target.value)}
          placeholder={t("courses.lessonTitlePlaceholder")}
          className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="url"
          aria-label={t("courses.videoUrlPlaceholder")}
          value={videoUrl}
          onChange={(e) => setVideoUrl(e.target.value)}
          placeholder={t("courses.videoUrlPlaceholder")}
          dir="ltr"
          className="flex-1 px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface"
        />
        <label className="flex items-center gap-1.5 cursor-pointer px-2">
          <input type="checkbox" checked={isFreePreview} onChange={(e) => setIsFreePreview(e.target.checked)} />
          <span>{t("courses.freePreview")}</span>
        </label>
        <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold cursor-pointer">
          {t("courses.saveLessonBtn")}
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <input
          aria-label={t("courses.quizQuestionPlaceholder")}
          type="text"
          value={quizQuestion}
          onChange={(e) => setQuizQuestion(e.target.value)}
          placeholder={t("courses.quizQuestionPlaceholder")}
          className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface"
        />
        <input
          aria-label={t("courses.quizOptionsPlaceholder")}
          type="text"
          value={quizOptionsText}
          onChange={(e) => setQuizOptionsText(e.target.value)}
          placeholder={t("courses.quizOptionsPlaceholder")}
          className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface"
        />
        <select
          aria-label={t("courses.quizCorrectLabel")}
          value={Math.min(quizCorrectIndex, selectableQuizOpts.length - 1)}
          onChange={(e) => setQuizCorrectIndex(Number(e.target.value))}
          className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface"
        >
          {selectableQuizOpts.map((opt, idx) => (
            <option key={idx} value={idx}>
              {t("courses.quizCorrectOption", { num: idx + 1 })}{parsedQuizOpts.length > 0 ? `: ${opt}` : ""}
            </option>
          ))}
        </select>
      </div>
    </form>
  );
}
