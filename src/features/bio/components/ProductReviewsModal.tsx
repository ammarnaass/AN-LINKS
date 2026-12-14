"use client";

import React from "react";
import { Star, X, Loader2, ShieldCheck } from "lucide-react";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { useEscapeKey } from "../utils/modal-a11y";
import { useBioProductReviews } from "../hooks/useBioProductReviews";
import { ProductReviewForm } from "./ProductReviewForm";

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
  const {
    reviews,
    averageRating,
    loading,
    buyerEmail,
    setBuyerEmail,
    orderId,
    setOrderId,
    buyerName,
    setBuyerName,
    rating,
    setRating,
    comment,
    setComment,
    submitting,
    feedback,
    handleSubmit,
  } = useBioProductReviews(username, productId);

  useEscapeKey(Boolean(productId), onClose);

  if (!productId) return null;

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

        <ProductReviewForm
          buyerEmail={buyerEmail}
          onEmailChange={setBuyerEmail}
          orderId={orderId}
          onOrderIdChange={setOrderId}
          buyerName={buyerName}
          onNameChange={setBuyerName}
          rating={rating}
          onRatingChange={setRating}
          comment={comment}
          onCommentChange={setComment}
          submitting={submitting}
          feedback={feedback}
          onSubmit={handleSubmit}
        />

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
