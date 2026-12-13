"use client";

import React from "react";
import { Download, FileText, Lock } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { CourseLessonDTO } from "../types/courses.types";
import { LessonQuizPanel } from "./LessonQuizPanel";

interface CoursePortalLessonContentProps {
  lesson: CourseLessonDTO;
  hasAccess: boolean;
  hasToken: boolean;
  completed: boolean;
  onToggleComplete: (lessonId: string) => void;
}

export function CoursePortalLessonContent({
  lesson,
  hasAccess,
  hasToken,
  completed,
  onToggleComplete,
}: CoursePortalLessonContentProps) {
  const { t } = useTranslation();
  const isUnlocked = hasAccess || lesson.isFreePreview;
  const hasAnyContent = Boolean(
    lesson.videoUrl || lesson.description || lesson.contentMarkdown || lesson.attachmentUrl || lesson.quizJson
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/20 pb-3">
        <h2 className="text-lg font-black">{lesson.title}</h2>
        {hasAccess && hasToken && (
          <button
            type="button"
            onClick={() => onToggleComplete(lesson.id)}
            className="px-3.5 py-1.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold cursor-pointer"
          >
            {completed ? t("portals.courses.completedCheck") : t("portals.courses.markComplete")}
          </button>
        )}
      </div>

      {!isUnlocked ? (
        <div className="p-10 rounded-2xl bg-surface-container border border-dashed border-outline-variant/40 text-center space-y-2">
          <Lock className="w-8 h-8 text-amber-500 mx-auto" />
          <p className="text-xs font-bold text-on-surface">{t("portals.courses.subscribersOnly")}</p>
          <p className="text-[11px] text-on-surface-variant">{t("portals.courses.unlockHint")}</p>
        </div>
      ) : (
        <>
          {lesson.videoUrl && (
            <div className="p-4 rounded-2xl bg-black/80 text-white text-center space-y-2">
              <video controls src={lesson.videoUrl} className="w-full max-h-[420px] rounded-xl" />
              <a
                href={lesson.videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] text-emerald-400 underline block"
              >
                {t("portals.courses.openVideoTab")}
              </a>
            </div>
          )}
          {lesson.description && (
            <p className="p-4 rounded-2xl bg-surface-container text-xs text-on-surface-variant leading-relaxed">
              {lesson.description}
            </p>
          )}
          {lesson.contentMarkdown && (
            <div className="p-4 rounded-2xl bg-surface-container text-xs text-on-surface leading-relaxed whitespace-pre-wrap">
              {lesson.contentMarkdown}
            </div>
          )}
          {lesson.attachmentUrl && (
            <a
              href={lesson.attachmentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-surface-container border border-outline-variant/40 text-xs font-bold text-primary hover:bg-surface-container-high transition"
            >
              <Download className="w-4 h-4" />
              <span>{t("portals.courses.downloadAttachment")}</span>
            </a>
          )}
          {!hasAnyContent && (
            <div className="p-8 rounded-2xl bg-surface-container text-center text-xs text-on-surface-variant flex flex-col items-center gap-2">
              <FileText className="w-6 h-6 text-primary" />
              <span>{t("portals.courses.readyForReview")}</span>
            </div>
          )}
          {lesson.quizJson && (
            <LessonQuizPanel
              quiz={lesson.quizJson}
              onPassed={() => {
                if (hasAccess && hasToken && !completed) {
                  onToggleComplete(lesson.id);
                }
              }}
            />
          )}
        </>
      )}
    </>
  );
}
