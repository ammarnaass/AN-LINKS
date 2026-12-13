"use client";

import React from "react";
import { Star } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

interface ProductReviewFormProps {
  buyerEmail: string;
  onEmailChange: (v: string) => void;
  orderId: string;
  onOrderIdChange: (v: string) => void;
  buyerName: string;
  onNameChange: (v: string) => void;
  rating: number;
  onRatingChange: (n: number) => void;
  comment: string;
  onCommentChange: (v: string) => void;
  submitting: boolean;
  feedback: string | null;
  onSubmit: (e: React.FormEvent) => void;
}

export function ProductReviewForm({
  buyerEmail, onEmailChange, orderId, onOrderIdChange, buyerName, onNameChange,
  rating, onRatingChange, comment, onCommentChange, submitting, feedback, onSubmit,
}: ProductReviewFormProps) {
  const { t } = useTranslation();

  return (
    <form onSubmit={onSubmit} className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 space-y-2.5">
      <p className="text-xs font-bold text-on-surface">{t("bio.reviewsAddTitle")}</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <input
          type="email"
          required
          value={buyerEmail}
          onChange={(e) => onEmailChange(e.target.value)}
          placeholder={t("bio.reviewsEmailPlaceholder")}
          className="px-3 py-2 rounded-xl bg-surface border border-outline-variant/30 text-xs"
        />
        <input
          type="text"
          required
          dir="ltr"
          value={orderId}
          onChange={(e) => onOrderIdChange(e.target.value)}
          placeholder={t("bio.reviewsOrderPlaceholder")}
          className="px-3 py-2 rounded-xl bg-surface border border-outline-variant/30 text-xs"
        />
        <input
          type="text"
          value={buyerName}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder={t("bio.reviewsNamePlaceholder")}
          className="px-3 py-2 rounded-xl bg-surface border border-outline-variant/30 text-xs"
        />
      </div>
      <div className="flex items-center gap-2 text-xs">
        <span>{t("bio.reviewsRatingLabel")}</span>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" onClick={() => onRatingChange(n)} className="p-1 cursor-pointer">
            <Star className={`w-4 h-4 ${n <= rating ? "text-amber-400 fill-amber-400" : "text-on-surface-variant"}`} />
          </button>
        ))}
      </div>
      <textarea
        required
        rows={2}
        value={comment}
        onChange={(e) => onCommentChange(e.target.value)}
        placeholder={t("bio.reviewsCommentPlaceholder")}
        className="w-full px-3 py-2 rounded-xl bg-surface border border-outline-variant/30 text-xs"
      />
      <button
        type="submit"
        disabled={submitting}
        className="w-full py-2 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
      >
        {submitting ? t("bio.reviewsSubmitting") : t("bio.reviewsSubmitBtn")}
      </button>
      {feedback && <p className="text-[11px] font-semibold text-amber-400">{feedback}</p>}
    </form>
  );
}
