"use client";

import React, { useId } from "react";
import { X, Plus, BookOpen, Loader2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { ConfirmActionModal } from "@/shared/ui";
import { CourseCurriculumModuleList } from "./CourseCurriculumModuleList";
import { CourseLessonForm } from "./CourseLessonForm";
import { useCurriculumEditor } from "../hooks/useCurriculumEditor";

interface CourseCurriculumEditorProps {
  productId: string | null;
  productTitle?: string;
  onClose: () => void;
}

export function CourseCurriculumEditor({ productId, productTitle, onClose }: CourseCurriculumEditorProps) {
  const { t, direction } = useTranslation();
  const titleId = useId();
  const {
    modules, moduleTitle, setModuleTitle, selectedModId, setSelectedModId, lessonTitle, setLessonTitle,
    videoUrl, setVideoUrl, quizQuestion, setQuizQuestion, quizOptionsText, setQuizOptionsText,
    quizCorrectIndex, setQuizCorrectIndex, isFreePreview, setIsFreePreview, loading,
    deletingModId, setDeletingModId, isDeleting, error,
    handleAddModule, handleAddLesson, handleConfirmDeleteModule, handleUpdateLesson, handleDeleteLesson,
  } = useCurriculumEditor(productId, onClose);

  if (!productId) return null;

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
          <CourseLessonForm
            modules={modules}
            selectedModId={selectedModId}
            setSelectedModId={setSelectedModId}
            lessonTitle={lessonTitle}
            setLessonTitle={setLessonTitle}
            videoUrl={videoUrl}
            setVideoUrl={setVideoUrl}
            isFreePreview={isFreePreview}
            setIsFreePreview={setIsFreePreview}
            quizQuestion={quizQuestion}
            setQuizQuestion={setQuizQuestion}
            quizOptionsText={quizOptionsText}
            setQuizOptionsText={setQuizOptionsText}
            quizCorrectIndex={quizCorrectIndex}
            setQuizCorrectIndex={setQuizCorrectIndex}
            onSubmit={handleAddLesson}
          />
        )}

        {loading ? (
          <div className="py-6 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>
        ) : (
          <CourseCurriculumModuleList
            modules={modules}
            onDeleteModule={(id) => setDeletingModId(id)}
            onUpdateLesson={handleUpdateLesson}
            onDeleteLesson={handleDeleteLesson}
          />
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
