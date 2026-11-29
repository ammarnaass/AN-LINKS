"use client";

import React, { useEffect, useState } from "react";
import { BookOpen, CheckCircle2, Lock, Play, Loader2, Award } from "lucide-react";
import { CourseLessonDTO, CoursePortalDataDTO } from "../types/courses.types";
import { CourseCertificateModal } from "./CourseCertificateModal";
import { LessonQuizPanel } from "./LessonQuizPanel";

interface CoursePlayerPortalProps {
  productId: string;
  token?: string;
}

export function CoursePlayerPortal({ productId, token }: CoursePlayerPortalProps) {
  const [portal, setPortal] = useState<CoursePortalDataDTO | null>(null);
  const [activeLesson, setActiveLesson] = useState<CourseLessonDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCert, setShowCert] = useState(false);

  useEffect(() => {
    const query = token ? `?token=${encodeURIComponent(token)}` : "";
    fetch(`/api/learn/${encodeURIComponent(productId)}${query}`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.success && d.portal) {
          setPortal(d.portal);
          const first = d.portal.modules?.[0]?.lessons?.[0] || null;
          setActiveLesson(first);
        }
      })
      .finally(() => setLoading(false));
  }, [productId, token]);

  const handleToggleComplete = async (lessonId: string) => {
    if (!portal || !token) return;
    const isCompleted = portal.completedLessonIds.includes(lessonId);
    const res = await fetch(`/api/learn/${encodeURIComponent(productId)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, lessonId, completed: !isCompleted }),
    });
    const d = await res.json();
    if (d?.success) {
      setPortal({ ...portal, completedLessonIds: d.completedLessonIds || [] });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface text-on-surface text-xs gap-2" dir="rtl">
        <Loader2 className="w-5 h-5 animate-spin text-primary" /><span>جارٍ تحميل بوابة الدورة...</span>
      </div>
    );
  }

  if (!portal) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface text-on-surface text-sm font-bold" dir="rtl">
        الدورة التعليمية غير متوفرة.
      </div>
    );
  }

  const totalLessons = portal.modules.reduce((acc, m) => acc + m.lessons.length, 0);
  const progressPct = totalLessons > 0 ? Math.round((portal.completedLessonIds.length / totalLessons) * 100) : 0;

  return (
    <div className="min-h-screen bg-surface text-on-surface font-cairo p-4 sm:p-8" dir="rtl">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="p-6 rounded-3xl bg-surface-container-low border border-outline-variant/30 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-primary flex items-center gap-1.5"><BookOpen className="w-4 h-4" /> بوابة التعلم الذكية | AN LINKS</span>
            <h1 className="text-xl sm:text-2xl font-black mt-1">{portal.title}</h1>
          </div>
          {portal.hasAccess && (
            <div className="flex items-center gap-2">
              <div className="px-4 py-2 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-500">
                نسبة الإنجاز: {progressPct}% ({portal.completedLessonIds.length}/{totalLessons})
              </div>
              {progressPct === 100 && totalLessons > 0 && (
                <button
                  type="button"
                  onClick={() => setShowCert(true)}
                  className="px-3.5 py-2 rounded-2xl bg-amber-500 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Award className="w-4 h-4" />
                  <span>إصدار الشهادة</span>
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
                        onClick={() => setActiveLesson(les)}
                        className={`w-full p-2.5 rounded-xl text-right text-xs flex items-center justify-between gap-2 transition cursor-pointer ${
                          activeLesson?.id === les.id ? "bg-primary text-on-primary font-bold" : "bg-surface-container hover:bg-surface-container-high text-on-surface"
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          {unlocked ? (done ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <Play className="w-3.5 h-3.5 shrink-0" />) : <Lock className="w-3.5 h-3.5 shrink-0 opacity-70" />}
                          <span className="truncate">{les.title}</span>
                        </span>
                        <span className="text-[10px] font-mono opacity-80">{les.durationMinutes}د</span>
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
                  {portal.hasAccess && token && (
                    <button
                      type="button"
                      onClick={() => handleToggleComplete(activeLesson.id)}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      {portal.completedLessonIds.includes(activeLesson.id) ? "مكتمل ✓" : "تحديد كمكتمل"}
                    </button>
                  )}
                </div>

                {activeLesson.videoUrl ? (
                  <div className="p-4 rounded-2xl bg-black/80 text-white text-center space-y-2">
                    <video controls src={activeLesson.videoUrl} className="w-full max-h-[420px] rounded-xl" />
                    <a href={activeLesson.videoUrl} target="_blank" rel="noopener noreferrer" className="text-[11px] text-emerald-400 underline block">فتح الفيديو في نافذة مستقلة</a>
                  </div>
                ) : (
                  <div className="p-10 rounded-2xl bg-surface-container border border-dashed border-outline-variant/40 text-center space-y-2">
                    <Lock className="w-8 h-8 text-amber-500 mx-auto" />
                    <p className="text-xs font-bold text-on-surface">هذا الدرس مخصص للمشتركين فقط</p>
                    <p className="text-[11px] text-on-surface-variant">أتمم شراء الدورة أو العضوية من صفحة صانع المحتوى لفتح جميع الدروس.</p>
                  </div>
                )}

                {activeLesson.contentMarkdown && (
                  <div className="p-4 rounded-2xl bg-surface-container text-xs leading-relaxed whitespace-pre-wrap">{activeLesson.contentMarkdown}</div>
                )}

                {activeLesson.quizJson && (
                  <LessonQuizPanel
                    quiz={activeLesson.quizJson}
                    onPassed={() => {
                      if (portal.hasAccess && token && !portal.completedLessonIds.includes(activeLesson.id)) {
                        void handleToggleComplete(activeLesson.id);
                      }
                    }}
                  />
                )}
              </>
            ) : (
              <p className="text-xs text-on-surface-variant text-center py-12">اختر درساً من القائمة للبدء.</p>
            )}
          </section>
        </div>
      </div>

      <CourseCertificateModal
        isOpen={showCert}
        onClose={() => setShowCert(false)}
        productId={productId}
        token={token}
        courseTitle={portal.title}
      />
    </div>
  );
}
