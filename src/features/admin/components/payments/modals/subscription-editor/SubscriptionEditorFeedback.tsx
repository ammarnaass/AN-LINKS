"use client";

import React from "react";
import { Check, AlertCircle } from "lucide-react";
import type { SubscriptionEditorFeedback as SubscriptionEditorFeedbackValue } from "../../../../types/subscription-editor.types";

export function SubscriptionEditorFeedback({
  feedback,
}: {
  feedback: SubscriptionEditorFeedbackValue;
}) {
  return (
    <div className={`p-3 rounded-xl text-xs flex items-center gap-2 ${feedback.type === "success" ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30" : "bg-error/15 text-error border border-error/30"}`}>
      {feedback.type === "success" ? <Check className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
      <span>{feedback.text}</span>
    </div>
  );
}
