"use client";

import React, { useState } from "react";
import { Trash2, Pencil, Check, X } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { CourseModuleDTO } from "../types/courses.types";

interface CourseCurriculumModuleListProps {
  modules: CourseModuleDTO[];
  onDeleteModule: (moduleId: string) => void;
  onUpdateLesson: (lessonId: string, title: string) => Promise<void>;
  onDeleteLesson: (lessonId: string) => Promise<void>;
}

export function CourseCurriculumModuleList({
  modules,
  onDeleteModule,
  onUpdateLesson,
  onDeleteLesson,
}: CourseCurriculumModuleListProps) {
  const { t } = useTranslation();
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const commitEdit = async (lessonId: string) => {
    if (!editingTitle.trim()) return;
    setBusyId(lessonId);
    try {
      await onUpdateLesson(lessonId, editingTitle.trim());
      setEditingLessonId(null);
      setEditingTitle("");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-3">
      {modules.map((m) => (
        <div key={m.id} className="p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-2 text-xs">
          <div className="flex items-center justify-between font-bold text-on-surface">
            <span>{m.title} {t("courses.lessonsCount", { count: m.lessons.length })}</span>
            <button type="button" onClick={() => onDeleteModule(m.id)} aria-label={t("courses.deleteModuleAria")} className="text-error p-1 cursor-pointer">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          {m.lessons.map((l) => (
            <div key={l.id} className="px-3 py-1.5 rounded-lg bg-surface-container text-[11px] flex items-center justify-between gap-2">
              {editingLessonId === l.id ? (
                <div className="flex-1 flex items-center gap-1.5">
                  <input
                    type="text"
                    aria-label={t("courses.lessonTitlePlaceholder")}
                    value={editingTitle}
                    onChange={(e) => setEditingTitle(e.target.value)}
                    className="flex-1 px-2 py-1 rounded bg-surface-container-lowest border border-outline-variant/40 text-on-surface text-[11px]"
                  />
                  <button
                    type="button"
                    disabled={busyId === l.id}
                    onClick={() => void commitEdit(l.id)}
                    aria-label={t("courses.saveLessonBtn")}
                    className="p-1 text-emerald-600 dark:text-emerald-400 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingLessonId(null)}
                    aria-label={t("common.cancel")}
                    className="p-1 text-on-surface-variant cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <span className="truncate">• {l.title}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {l.isFreePreview && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[10px]">
                        {t("courses.freeBadge")}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingLessonId(l.id);
                        setEditingTitle(l.title);
                      }}
                      aria-label={t("courses.editLessonAria")}
                      className="text-on-surface-variant hover:text-primary p-1 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === l.id}
                      onClick={async () => {
                        setBusyId(l.id);
                        try {
                          await onDeleteLesson(l.id);
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      aria-label={t("courses.deleteLessonAria")}
                      className="text-error hover:opacity-80 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
