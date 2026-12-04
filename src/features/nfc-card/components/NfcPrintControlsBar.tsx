"use client";

import React from "react";
import { PrintPaperSize, PrintSide } from "../types/nfc-print.types";

interface NfcPrintControlsBarProps {
  side: PrintSide;
  onSideChange: (side: PrintSide) => void;
  paperSize: PrintPaperSize;
  onPaperSizeChange: (paperSize: PrintPaperSize) => void;
  includeCropMarks: boolean;
  onIncludeCropMarksChange: (v: boolean) => void;
  includeBleed: boolean;
  onIncludeBleedChange: (v: boolean) => void;
}

/** Print studio toolbar for selecting card side, paper size, crop marks, and bleed. */
export function NfcPrintControlsBar({
  side,
  onSideChange,
  paperSize,
  onPaperSizeChange,
  includeCropMarks,
  onIncludeCropMarksChange,
  includeBleed,
  onIncludeBleedChange,
}: NfcPrintControlsBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-surface-container-low border border-outline-variant/20 text-xs print:hidden">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-bold text-on-surface">عرض الوجه:</span>
        {(["both", "front", "back"] as PrintSide[]).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onSideChange(s)}
            className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
              side === s
                ? "bg-primary text-on-primary shadow-sm"
                : "bg-surface-container text-on-surface-variant hover:text-on-surface"
            }`}
          >
            {s === "both" ? "الوجهان معاً" : s === "front" ? "الأمامي" : "الخلفي"}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-1.5 font-semibold text-on-surface-variant">
          <span>الورق:</span>
          <select
            value={paperSize}
            onChange={(e) => onPaperSizeChange(e.target.value as PrintPaperSize)}
            className="px-2 py-1 rounded-lg bg-surface-container border border-outline-variant/30 text-xs text-on-surface"
          >
            <option value="A4">A4</option>
            <option value="Letter">Letter</option>
            <option value="card-only">مقاس البطاقة فقط</option>
          </select>
        </label>

        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeCropMarks}
            onChange={(e) => onIncludeCropMarksChange(e.target.checked)}
            className="w-4 h-4 rounded text-primary border-outline-variant focus:ring-primary"
          />
          <span className="font-semibold text-on-surface-variant">علامات القص</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeBleed}
            onChange={(e) => onIncludeBleedChange(e.target.checked)}
            className="w-4 h-4 rounded text-primary border-outline-variant focus:ring-primary"
          />
          <span className="font-semibold text-on-surface-variant">تسييل 3mm</span>
        </label>
      </div>
    </div>
  );
}
