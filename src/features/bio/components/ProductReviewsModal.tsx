"use client";

import React, { useEffect, useState } from "react";
import { Star, X, Loader2, ShieldCheck } from "lucide-react";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { useEscapeKey } from "../utils/modal-a11y";

interface ReviewEntry {
  id: string;
  buyerName: string;
  rating: number;
  comment: string;
  isVerified: boolean;
  createdAt: string;
}

interface ProductReviewsModalProps {
  username: string;
  productId: string | null;
  productTitle?: string;
  onClose: () => void;
}

export function ProductReviewsModal({
  username,
  productId,
  productTitle,
  onClose,
}: ProductReviewsModalProps) {
  const { locale, direction, t } = useTranslation();
  const [reviews, setReviews] = useState<ReviewEntry[]>([]);
  const [averageRating, setAverageRating] = useState(0);
  const [loading, setLoading] = useState(false);
  const [buyerEmail, setBuyerEmail] = useState("");
  const [orderId, setOrderId] = useState("");
  const [buyerName, setBuyerName] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEscapeKey(Boolean(productId), onClose);

  useEffect(() => {
    if (!productId) return;
    setLoading(true);
    setFeedback(null);
    fetch(`/api/bio/${encodeURIComponent(username)}/reviews?productId=${encodeURIComponent(productId)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.success) {
          setReviews(d.reviews || []);
          setAverageRating(d.averageRating || 0);
        }
      })
      .finally(() => setLoading(false));
  }, [username, productId]);

  if (!productId) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/bio/${encodeURIComponent(username)}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          buyerEmail,
          orderId: orderId.trim() || undefined,
          buyerName,
          rating,
          comment,
        }),
      });
      const d = await res.json();
      if (!res.ok || !d.success) {
        setFeedback(d.error || t("bio.reviewsSaveError"));
        return;
      }
      setReviews((prev) => [d.review, ...prev.filter((r) => r.id !== d.review.id)]);
      setComment("");
      setFeedback(t("bio.reviewsSavedSuccess"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className={`fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 ${getFontClass(locale)}`}
      dir={direction}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-reviews-modal-title"
        className="w-full max-w-lg rounded-3xl bg-surface-container border border-outline-variant/40 p-6 space-y-5 max-h-[85vh] overflow-y-auto shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 id="product-reviews-modal-title" className="text-sm font-black text-on-surface flex items-center gap-1.5">
              <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
              <span>{t("bio.reviewsTitle")} {productTitle ? `— ${productTitle}` : ""}</span>
            </h3>
            <p className="text-[11px] text-on-surface-variant mt-0.5">
              {t("bio.reviewsAverage", { avg: averageRating, count: reviews.length })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="p-1.5 rounded-xl hover:bg-surface-container-high cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 space-y-2.5">
          <p className="text-xs font-bold text-on-surface">{t("bio.reviewsAddTitle")}</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="email"
              required
              value={buyerEmail}
              onChange={(e) => setBuyerEmail(e.target.value)}
              placeholder={t("bio.reviewsEmailPlaceholder")}
              className="px-3 py-2 rounded-xl bg-surface border border-outline-variant/30 text-xs"
            />
            <input
              type="text"
              required
              dir="ltr"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder={t("bio.reviewsOrderPlaceholder")}
              className="px-3 py-2 rounded-xl bg-surface border border-outline-variant/30 text-xs"
            />
            <input
              type="text"
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              placeholder={t("bio.reviewsNamePlaceholder")}
              className="px-3 py-2 rounded-xl bg-surface border border-outline-variant/30 text-xs"
            />
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span>{t("bio.reviewsRatingLabel")}</span>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(n)}
                className="p-1 cursor-pointer"
              >
                <Star className={`w-4 h-4 ${n <= rating ? "text-amber-400 fill-amber-400" : "text-on-surface-variant"}`} />
              </button>
            ))}
          </div>
          <textarea
            required
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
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

        {loading ? (
          <div className="py-6 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>
        ) : reviews.length === 0 ? (
          <p className="text-xs text-on-surface-variant text-center py-4">{t("bio.reviewsEmpty")}</p>
        ) : (
          <div className="space-y-2.5">
            {reviews.map((r) => (
              <div key={r.id} className="p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant/20 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-on-surface flex items-center gap-1">
                    {r.buyerName}
                    {r.isVerified && <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />}
                  </span>
                  <span className="text-amber-400 font-mono font-bold">{"★".repeat(r.rating)}</span>
                </div>
                <p className="text-[11px] text-on-surface-variant leading-relaxed">{r.comment}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
