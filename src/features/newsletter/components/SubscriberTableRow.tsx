"use client";

import React from "react";
import { Trash2, CheckCircle, XCircle } from "lucide-react";
import type { SubscriberItem } from "../types/newsletter.types";

interface SubscriberTableRowProps {
  sub: SubscriberItem;
  intlLocale: string;
  onToggleStatus: (sub: SubscriberItem) => void;
  onRequestDelete: (sub: SubscriberItem) => void;
  t: (key: string) => string;
}

export function SubscriberTableRow({
  sub,
  intlLocale,
  onToggleStatus,
  onRequestDelete,
  t,
}: SubscriberTableRowProps) {
  const isActive = sub.status !== "UNSUBSCRIBED";

  return (
    <tr className="hover:bg-surface-container/40 transition">
      <td className="py-3 px-4 font-mono text-on-surface" dir="ltr">{sub.email}</td>
      <td className="py-3 px-4 text-on-surface-variant">{sub.name || "—"}</td>
      <td className="py-3 px-4 text-[11px] text-outline">
        {sub.source === "manual" ? t("newsletter.sourceManual") : t("newsletter.sourceBio")}
      </td>
      <td className="py-3 px-4">
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
            isActive
              ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
              : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
          }`}
        >
          {isActive ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
          <span>{isActive ? t("newsletter.subActive") : t("newsletter.subUnsubscribed")}</span>
        </span>
      </td>
      <td className="py-3 px-4 text-on-surface-variant text-[11px]">
        {new Date(sub.createdAt).toLocaleDateString(intlLocale, { year: "numeric", month: "short", day: "numeric" })}
      </td>
      <td className="py-3 px-4 text-center">
        <div className="flex items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggleStatus(sub)}
            title={isActive ? t("newsletter.toggleUnsubTitle") : t("newsletter.toggleActiveTitle")}
            className="p-1.5 rounded-lg hover:bg-surface-container text-on-surface-variant hover:text-on-surface transition"
          >
            {isActive ? (
              <XCircle className="w-4 h-4 text-amber-400/80 hover:text-amber-400" />
            ) : (
              <CheckCircle className="w-4 h-4 text-emerald-400/80 hover:text-emerald-400" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onRequestDelete(sub)}
            title={t("newsletter.deleteSubTitle")}
            aria-label={t("newsletter.deleteSubTitle")}
            className="p-1.5 rounded-lg hover:bg-error-container/20 text-on-surface-variant hover:text-error transition"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </td>
    </tr>
  );
}
