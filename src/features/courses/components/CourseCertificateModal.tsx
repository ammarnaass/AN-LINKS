"use client";

import React from "react";
import { Award, Printer, X } from "lucide-react";

interface CourseCertificateModalProps {
  isOpen: boolean;
  onClose: () => void;
  courseTitle: string;
  studentEmail?: string;
  certificateId: string;
}

export function CourseCertificateModal({
  isOpen,
  onClose,
  courseTitle,
  studentEmail,
  certificateId,
}: CourseCertificateModalProps) {
  if (!isOpen) return null;

  const issuedDate = new Date().toLocaleDateString("ar-SA", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl">
      <div className="w-full max-w-2xl rounded-3xl bg-surface-container border-2 border-emerald-500/40 p-8 space-y-6 text-center shadow-2xl">
        <div className="flex items-center justify-between print:hidden">
          <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
            <Award className="w-4 h-4" /> شهادة إتمام معتمدة (100%)
          </span>
          <button type="button" onClick={onClose} className="p-1.5 rounded-xl hover:bg-surface-container-high">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-8 rounded-2xl bg-gradient-to-br from-emerald-950/50 via-surface-container-low to-surface border border-emerald-500/30 space-y-4">
          <Award className="w-12 h-12 text-amber-400 mx-auto" />
          <p className="text-xs uppercase tracking-widest text-emerald-400 font-bold">AN LINKS ACADEMY</p>
          <h2 className="text-2xl font-black text-on-surface">شهادة إتمام الدورة بنجاح</h2>
          <p className="text-xs text-on-surface-variant">تُمنح هذه الشهادة تقديراً لإتمام جميع دروس ومتطلبات</p>
          <p className="text-lg font-extrabold text-primary">{courseTitle}</p>
          {studentEmail && (
            <p className="text-xs font-mono text-on-surface" dir="ltr">
              {studentEmail}
            </p>
          )}
          <div className="pt-4 border-t border-outline-variant/30 flex items-center justify-between text-[11px] text-on-surface-variant">
            <span>تاريخ الإصدار: {issuedDate}</span>
            <span dir="ltr">ID: {certificateId}</span>
          </div>
        </div>

        <div className="flex justify-center gap-3 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة / حفظ كـ PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}
