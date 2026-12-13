"use client";

import { useState } from "react";
import type { ProductBlueprintDTO } from "@/features/ai";
import {
  generateAiProductBlueprint,
  publishAiProductBlueprint,
} from "../services/settings-ai.client";

/** Manage AI product blueprint generation and publishing state for AiProductStudioModal. */
export function useAiProductStudio(params: {
  t: (key: string) => string;
  onPublished: (product: { id: string; title: string; price: number; currency: string; fileUrl?: string }) => void;
  onClose: () => void;
}) {
  const { t, onPublished, onClose } = params;
  const [topic, setTopic] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [customPrice, setCustomPrice] = useState("");
  const [blueprint, setBlueprint] = useState<ProductBlueprintDTO | null>(null);
  const [loading, setLoading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { ok, data } = await generateAiProductBlueprint(topic, targetAudience);
      if (!ok || !data.success || !data.blueprint) {
        setError(data.error || t("settings.aiStudioGenErr"));
        return;
      }
      setBlueprint(data.blueprint);
      setCustomPrice(String(data.blueprint.suggestedPrice || 149));
    } catch {
      setError(t("settings.aiSaveNetworkErr"));
    } finally {
      setLoading(false);
    }
  };

  const handlePublish = async () => {
    if (!blueprint) return;
    setPublishing(true);
    setError(null);
    try {
      const { ok, data } = await publishAiProductBlueprint(
        blueprint,
        Number(customPrice) || blueprint.suggestedPrice
      );
      if (!ok || !data.success || !data.product) {
        setError(data.error || t("settings.aiStudioPubErr"));
        return;
      }
      onPublished({
        id: data.product.productId,
        title: data.product.title,
        price: data.product.price,
        currency: data.product.currency,
        fileUrl: data.product.fileUrl,
      });
      setBlueprint(null);
      setTopic("");
      onClose();
    } catch {
      setError(t("settings.aiStudioPubNetErr"));
    } finally {
      setPublishing(false);
    }
  };

  return {
    topic,
    setTopic,
    targetAudience,
    setTargetAudience,
    customPrice,
    setCustomPrice,
    blueprint,
    loading,
    publishing,
    error,
    handleGenerate,
    handlePublish,
  };
}
