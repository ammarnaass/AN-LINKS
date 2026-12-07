"use client";

import React from "react";
import {
  AlertTriangle, Award, BookOpen, CheckCircle2, Download,
  FileText, Loader2, Lock, Play, RefreshCw,
} from "lucide-react";
import { getDictionary, getFontClass, useTranslation } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { CourseLessonDTO, CoursePortalDataDTO } from "../types/courses.types";
import { CourseCertificateModal } from "./CourseCertificateModal";
import { LessonQuizPanel } from "./LessonQuizPanel";

export async function fetchCoursePortal(
  productId: string,
  token?: string,
  fetchFn: typeof fetch = fetch,
  locale: Locale = "ar"
): Promise<{ portal: CoursePortalDataDTO | null; error: string | null }> {
  const dict = getDictionary(locale);
  const query = token ? `?token=${encodeURIComponent(token)}` : "";
  try {
    const res = await fetchFn(`/api/learn/${encodeURIComponent(productId)}${query}`);
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success || !data?.portal) {
      return { portal: null, error: data?.error || dict.portals.courses.loadFailed };
    }
    return { portal: data.portal as CoursePortalDataDTO, error: null };
  } catch {
    return { portal: null, error: dict.portals.courses.connectError };
  }
}

export interface CoursePortalViewProps {
  productId: string;
  token?: string;
  portal: CoursePortalDataDTO | null;
  activeLesson: CourseLessonDTO | null;
  loading: boolean;
  error: string | null;
  showCert: boolean;
  onRetry: () => void;
  onSelectLesson: (lesson: CourseLessonDTO) => void;
  onToggleComplete: (lessonId: string) => void;
  onOpenCert: () => void;
  onCloseCert: () => void;
}

export function CoursePortalView({
  productId, token, portal, activeLesson, loading, error, showCert,
  onRetry, onSelectLesson, onToggleComplete, onOpenCert, onCloseCert,
}: CoursePortalViewProps) {
  const { locale, direction, t } = useTranslation();
  const fontClass = getFontClass(locale);

  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center bg-surface text-on-surface text-xs gap-2 ${fontClass}`} dir={direction}>
        <Loader2 className="w-5 h-5 animate-spin text-primary" /><span>{t("portals.courses.loadingPortal")}</span>
      </div>
    );
  }

  if (error || !portal) {
    return (
      <div className={`min-h-screen flex items-center justify-center bg-surface text-on-surface p-4 ${fontClass}`} dir={direction}>
        <div className="max-w-md w-full p-6 rounded-3xl bg-surface-container border border-outline-variant/30 text-center space-y-4">
          <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto" />
          <p className="text-sm font-bold text-on-surface">{error || t("portals.courses.unavailable")}</p>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold hover:brightness-110 transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t("portals.courses.retry")}</span>
          </button>
        </div>
      </div>
    );
  }

  const totalLessons = portal.modules.reduce((acc, m) => acc + m.lessons.length, 0);
  const progressPct = totalLessons > 0 ? Math.round((portal.completedLessonIds.length / totalLessons) * 100) : 0;
  const isLessonUnlocked = Boolean(activeLesson && (portal.hasAccess || activeLesson.isFreePreview));
  const hasAnyContent = Boolean(
    activeLesson?.videoUrl || activeLesson?.description || activeLesson?.contentMarkdown || activeLesson?.attachmentUrl || activeLesson?.quizJson
  );

  return (
    <div className={`min-h-screen bg-surface text-on-surface p-4 sm:p-8 ${fontClass}`} dir={direction}>
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="p-6 rounded-3xl bg-surface-container-low border border-outline-variant/30 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-primary flex items-center gap-1.5">
              <BookOpen className="w-4 h-4" /> {t("portals.courses.portalBrand")}
            </span>
            <h1 className="text-xl sm:text-2xl font-black mt-1">{portal.title}</h1>
          </div>
          {portal.hasAccess && (
            <div className="flex items-center gap-2">
              <div className="px-4 py-2 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-500">
                {t("portals.courses.progressLabel")} {progressPct}% ({portal.completedLessonIds.length}/{totalLessons})
              </div>
              {progressPct === 100 && totalLessons > 0 && (
                <button
                  type="button"
                  onClick={onOpenCert}
                  className="px-3.5 py-2 rounded-2xl bg-amber-500 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Award className="w-4 h-4" />
                  <span>{t("portals.courses.issueCertificate")}</span>
                </button>
              )}
            </div>
          )}
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <aside className="lg:col-span-4 space-y-3">
            {portal.modules.map((mod) => (
              <div key={mod.id} className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 space-y-2">
                <h3 className="text-xs font-black text-on-surface">{mod.title}</h3>
                <div className="space-y-1.5">
                  {mod.lessons.map((les) => {
                    const done = portal.completedLessonIds.includes(les.id);
                    const unlocked = portal.hasAccess || les.isFreePreview;
                    return (
                      <button
                        key={les.id}
                        type="button"
                        onClick={() => onSelectLesson(les)}
                        className={`w-full p-2.5 rounded-xl text-start text-xs flex items-center justify-between gap-2 transition cursor-pointer ${
                          activeLesson?.id === les.id ? "bg-primary text-on-primary font-bold" : "bg-surface-container hover:bg-surface-container-high text-on-surface"
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          {unlocked ? (done ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <Play className="w-3.5 h-3.5 shrink-0" />) : <Lock className="w-3.5 h-3.5 shrink-0 opacity-70" />}
                          <span className="truncate">{les.title}</span>
                        </span>
                        <span className="text-[10px] font-mono opacity-80">{les.durationMinutes}{t("portals.courses.minuteShort")}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </aside>

          <section className="lg:col-span-8 p-6 rounded-3xl bg-surface-container-low border border-outline-variant/30 space-y-4">
            {activeLesson ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/20 pb-3">
                  <h2 className="text-lg font-black">{activeLesson.title}</h2>
                  {portal.hasAccess && Boolean(token) && (
                    <button
                      type="button"
                      onClick={() => onToggleComplete(activeLesson.id)}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      {portal.completedLessonIds.includes(activeLesson.id)
                        ? t("portals.courses.completedCheck")
                        : t("portals.courses.markComplete")}
                    </button>
                  )}
                </div>

                {!isLessonUnlocked ? (
                  <div className="p-10 rounded-2xl bg-surface-container border border-dashed border-outline-variant/40 text-center space-y-2">
                    <Lock className="w-8 h-8 text-amber-500 mx-auto" />
                    <p className="text-xs font-bold text-on-surface">{t("portals.courses.subscribersOnly")}</p>
                    <p className="text-[11px] text-on-surface-variant">{t("portals.courses.unlockHint")}</p>
                  </div>
                ) : (
                  <>
                    {activeLesson.videoUrl && (
                      <div className="p-4 rounded-2xl bg-black/80 text-white text-center space-y-2">
                        <video controls src={activeLesson.videoUrl} className="w-full max-h-[420px] rounded-xl" />
                        <a href={activeLesson.videoUrl} target="_blank" rel="noopener noreferrer" className="text-[11px] text-emerald-400 underline block">
                          {t("portals.courses.openVideoTab")}
                        </a>
                      </div>
                    )}
                    {activeLesson.description && (
                      <p className="p-4 rounded-2xl bg-surface-container text-xs text-on-surface-variant leading-relaxed">{activeLesson.description}</p>
                    )}
                    {activeLesson.contentMarkdown && (
                      <div className="p-4 rounded-2xl bg-surface-container text-xs text-on-surface leading-relaxed whitespace-pre-wrap">{activeLesson.contentMarkdown}</div>
                    )}
                    {activeLesson.attachmentUrl && (
                      <a
                        href={activeLesson.attachmentUrl}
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
                    {activeLesson.quizJson && (
                      <LessonQuizPanel
                        quiz={activeLesson.quizJson}
                        onPassed={() => {
                          if (portal.hasAccess && token && !portal.completedLessonIds.includes(activeLesson.id)) {
                            onToggleComplete(activeLesson.id);
                          }
                        }}
                      />
                    )}
                  </>
                )}
              </>
            ) : (
              <p className="text-xs text-on-surface-variant text-center py-12">{t("portals.courses.selectLessonPrompt")}</p>
            )}
          </section>
        </div>
      </div>

      <CourseCertificateModal isOpen={showCert} onClose={onCloseCert} productId={productId} token={token} courseTitle={portal.title} />
    </div>
  );
}
