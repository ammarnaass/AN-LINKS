"use client";

import React, { useEffect, useState, useCallback, useId } from "react";
import { X, Plus, Trash2, BookOpen, Video, Loader2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { ConfirmActionModal } from "@/shared/ui";
import { useEscapeKey } from "@/shared/ui/modal-a11y";
import { CourseModuleDTO } from "../types/courses.types";

interface CourseCurriculumEditorProps {
  productId: string | null;
  productTitle?: string;
  onClose: () => void;
}

export function CourseCurriculumEditor({ productId, productTitle, onClose }: CourseCurriculumEditorProps) {
  const { t, direction } = useTranslation();
  const titleId = useId();
  const [modules, setModules] = useState<CourseModuleDTO[]>([]);
  const [moduleTitle, setModuleTitle] = useState("");
  const [selectedModId, setSelectedModId] = useState("");
  const [lessonTitle, setLessonTitle] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [quizQuestion, setQuizQuestion] = useState("");
  const [quizOptionsText, setQuizOptionsText] = useState("");
  const [isFreePreview, setIsFreePreview] = useState(false);
  const [loading, setLoading] = useState(false);
  const [deletingModId, setDeletingModId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEscapeKey(Boolean(productId) && !deletingModId, onClose);

  useEffect(() => {
    setSelectedModId("");
    setModules([]);
    setError(null);
  }, [productId]);

  const loadCurriculum = useCallback(async () => {
    if (!productId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/courses/${encodeURIComponent(productId)}/curriculum`);
      const d = await res.json().catch(() => null);
      if (res.ok && d?.success) {
        const mods: CourseModuleDTO[] = d.modules || [];
        setModules(mods);
        setSelectedModId((prev) =>
          prev && mods.some((m) => m.id === prev) ? prev : mods[0]?.id || ""
        );
      } else {
        setError(d?.error || t("courses.loadFailed"));
      }
    } catch {
      setError(t("courses.loadNetworkError"));
    } finally {
      setLoading(false);
    }
  }, [productId, t]);

  useEffect(() => {
    loadCurriculum();
  }, [loadCurriculum]);

  if (!productId) return null;

  const handleAddModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moduleTitle.trim()) return;
    setError(null);
    try {
      const res = await fetch(`/api/courses/${encodeURIComponent(productId)}/curriculum`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: moduleTitle }),
      });
      const d = await res.json().catch(() => null);
      if (res.ok && d?.success) {
        setModuleTitle("");
        await loadCurriculum();
      } else {
        setError(d?.error || t("courses.addModuleFailed"));
      }
    } catch {
      setError(t("courses.addModuleNetworkError"));
    }
  };

  const handleAddLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedModId || !lessonTitle.trim()) return;
    setError(null);
    const opts = quizOptionsText.split(/[،,]/).map((s) => s.trim()).filter(Boolean);
    const quizJson = quizQuestion.trim() && opts.length >= 2
      ? { question: quizQuestion.trim(), options: opts, correctIndex: 0 }
      : null;
    try {
      const res = await fetch(`/api/courses/${encodeURIComponent(productId)}/curriculum`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "lesson", moduleId: selectedModId, title: lessonTitle, videoUrl, isFreePreview, quizJson }),
      });
      const d = await res.json().catch(() => null);
      if (res.ok && d?.success) {
        setLessonTitle("");
        setVideoUrl("");
        setQuizQuestion("");
        setQuizOptionsText("");
        setIsFreePreview(false);
        await loadCurriculum();
      } else {
        setError(d?.error || t("courses.addLessonFailed"));
      }
    } catch {
      setError(t("courses.addLessonNetworkError"));
    }
  };

  const handleConfirmDeleteModule = async () => {
    if (!deletingModId) return;
    setIsDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/courses/${encodeURIComponent(productId)}/curriculum?moduleId=${encodeURIComponent(deletingModId)}`, { method: "DELETE" });
      const d = await res.json().catch(() => null);
      if (!res.ok || !d?.success) {
        setError(d?.error || t("courses.deleteModuleFailed"));
        return;
      }
      setDeletingModId(null);
      await loadCurriculum();
    } catch {
      setError(t("courses.deleteModuleNetworkError"));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      dir={direction}
      onClick={(e) => {
        if (e.target === e.currentTarget && !deletingModId) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
    >
      <div className="w-full max-w-2xl rounded-3xl bg-surface-container border border-outline-variant/30 p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto relative">
        {error && <p className="text-xs text-error font-semibold bg-error/10 p-2.5 rounded-xl">{error}</p>}
        <button type="button" onClick={onClose} aria-label={t("common.close")} className="absolute top-4 end-4 p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface cursor-pointer">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-primary/15 text-primary flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h3 id={titleId} className="text-base font-black text-on-surface">{t("courses.editorTitle", { title: productTitle || "" })}</h3>
            <p className="text-xs text-on-surface-variant">{t("courses.editorSubtitle")}</p>
          </div>
        </div>

        <form onSubmit={handleAddModule} className="flex gap-2 text-xs">
          <input
            type="text"
            required
            value={moduleTitle}
            onChange={(e) => setModuleTitle(e.target.value)}
            placeholder={t("courses.newModulePlaceholder")}
            className="flex-1 px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-on-surface"
          />
          <button type="submit" className="px-4 py-2 rounded-xl bg-primary text-on-primary font-bold flex items-center gap-1 cursor-pointer">
            <Plus className="w-4 h-4" /><span>{t("courses.addModuleBtn")}</span>
          </button>
        </form>

        {modules.length > 0 && (
          <form onSubmit={handleAddLesson} className="p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-2.5 text-xs">
            <div className="font-bold text-on-surface flex items-center gap-1.5"><Video className="w-3.5 h-3.5 text-primary" /><span>{t("courses.addLessonTitle")}</span></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select value={selectedModId} onChange={(e) => setSelectedModId(e.target.value)} className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface">
                {modules.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
              </select>
              <input type="text" required value={lessonTitle} onChange={(e) => setLessonTitle(e.target.value)} placeholder={t("courses.lessonTitlePlaceholder")} className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input type="url" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder={t("courses.videoUrlPlaceholder")} dir="ltr" className="flex-1 px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface" />
              <label className="flex items-center gap-1.5 cursor-pointer px-2"><input type="checkbox" checked={isFreePreview} onChange={(e) => setIsFreePreview(e.target.checked)} /><span>{t("courses.freePreview")}</span></label>
              <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold cursor-pointer">{t("courses.saveLessonBtn")}</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input type="text" value={quizQuestion} onChange={(e) => setQuizQuestion(e.target.value)} placeholder={t("courses.quizQuestionPlaceholder")} className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface" />
              <input type="text" value={quizOptionsText} onChange={(e) => setQuizOptionsText(e.target.value)} placeholder={t("courses.quizOptionsPlaceholder")} className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface" />
            </div>
          </form>
        )}

        {loading ? (
          <div className="py-6 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>
        ) : (
          <div className="space-y-3">
            {modules.map((m) => (
              <div key={m.id} className="p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-2 text-xs">
                <div className="flex items-center justify-between font-bold text-on-surface">
                  <span>{m.title} {t("courses.lessonsCount", { count: m.lessons.length })}</span>
                  <button type="button" onClick={() => setDeletingModId(m.id)} aria-label={t("courses.deleteModuleAria")} className="text-error p-1 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
                {m.lessons.map((l) => (
                  <div key={l.id} className="px-3 py-1.5 rounded-lg bg-surface-container text-[11px] flex items-center justify-between">
                    <span>• {l.title}</span>
                    {l.isFreePreview && <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 text-[10px]">{t("courses.freeBadge")}</span>}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmActionModal
        isOpen={Boolean(deletingModId)}
        title={t("courses.deleteModuleConfirmTitle")}
        description={t("courses.deleteModuleConfirmDesc")}
        confirmLabel={t("common.delete")}
        isLoading={isDeleting}
        onClose={() => setDeletingModId(null)}
        onConfirm={handleConfirmDeleteModule}
      />
    </div>
  );
}
