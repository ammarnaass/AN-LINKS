"use client";

import type React from "react";
import { useEffect, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { fetchBioProductReviews, submitBioProductReview } from "../services/bio-engagement.client";

export interface ReviewEntry {
  id: string;
  buyerName: string;
  rating: number;
  comment: string;
  isVerified: boolean;
  createdAt: string;
}

/** Loads public digital product reviews and submits new buyer reviews. */
export function useBioProductReviews(username: string, productId: string | null) {
  const { t } = useTranslation();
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

  useEffect(() => {
    if (!productId) return;
    setLoading(true);
    setFeedback(null);
    fetchBioProductReviews(username, productId)
      .then(({ data: d }) => {
        if (d?.success) {
          setReviews(d.reviews || []);
          setAverageRating(d.averageRating || 0);
        }
      })
      .finally(() => setLoading(false));
  }, [username, productId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!productId) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const { ok, data: d } = await submitBioProductReview(username, {
        productId,
        buyerEmail,
        orderId: orderId.trim() || undefined,
        buyerName,
        rating,
        comment,
      });
      if (!ok || !d.success || !d.review) {
        setFeedback(d.error || t("bio.reviewsSaveError"));
        return;
      }
      setReviews((prev) => [d.review!, ...prev.filter((r) => r.id !== d.review!.id)]);
      setComment("");
      setFeedback(t("bio.reviewsSavedSuccess"));
    } finally {
      setSubmitting(false);
    }
  }

  return {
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
  };
}
