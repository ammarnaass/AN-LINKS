"use client";

import React, { useMemo, useState } from "react";
import { AlertCircle, Link2, RotateCw } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import {
  NFC_CARD_MATERIALS,
  NFC_CARD_SHAPES,
  type NfcCardConfigDTO,
} from "../types/nfc.types";
import { generateCode128Svg } from "../utils/code128";
import { resolveCardSurfaceTokens } from "../utils/nfc-surface-style.utils";
import { CardFrontFace } from "./CardFrontFace";
import { CardBackFace } from "./CardBackFace";

export function NfcOrderMiniPreview({
  card,
  liveQrSvg,
}: {
  card: NfcCardConfigDTO;
  liveQrSvg?: string;
}) {
  const { locale, direction, t } = useTranslation();
  const [face, setFace] = useState<"front" | "back">("front");
  const l = (ar: string, en: string, fr: string) =>
    locale === "en" ? en : locale === "fr" ? fr : ar;

  const material = useMemo(
    () => NFC_CARD_MATERIALS.find((m) => m.key === card.material) || NFC_CARD_MATERIALS[0],
    [card.material]
  );
  const shape = useMemo(
    () => NFC_CARD_SHAPES.find((s) => s.key === card.cardShape) || NFC_CARD_SHAPES[0],
    [card.cardShape]
  );
  const isVertical = card.orientation === "vertical";
  const surface = useMemo(() => resolveCardSurfaceTokens(card), [card]);
  const activeFace = face === "front" ? surface.front : surface.back;
  const activeStyle = activeFace.isOverridden
    ? { background: activeFace.cssBackground, color: activeFace.textColor }
    : undefined;

  const barcodeSvg = useMemo(
    () =>
      generateCode128Svg(card.barcodeValue || `AN-${card.username.toUpperCase()}`, {
        fgColor: "#0f172a",
        bgColor: "#ffffff",
        height: 36,
        showText: true,
      }),
    [card.barcodeValue, card.username]
  );

  const programmedUrl =
    card.targetMode === "DIRECT_URL" && card.customTargetUrl
      ? card.customTargetUrl
      : card.nfcTapUrl;

  const targetModeLabel =
    card.targetMode === "DIRECT_URL"
      ? l("رابط مباشر", "Direct URL", "Lien direct")
      : card.targetMode === "VCARD"
        ? l("بطاقة اتصال", "vCard", "vCard")
        : l("صفحة الروابط", "Bio Page", "Page Bio");

  // Render canonical studio sizes inside a scaled container so vertical & horizontal layouts match 1:1
  const scale = isVertical ? 0.56 : 0.66;
  const naturalW = isVertical ? 265 : 400;
  const naturalH = isVertical ? 420 : 252;

  return (
    <div className="p-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/25 space-y-2.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-bold text-on-surface">
          {l("معاينة التصميم الفعلي للطباعة", "Live Print Preview", "Aperçu d'impression")}
        </span>
        <button
          type="button"
          onClick={() => setFace((f) => (f === "front" ? "back" : "front"))}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-on-surface font-semibold cursor-pointer"
        >
          <RotateCw className="w-3 h-3" />
          <span>{face === "front" ? t("nfcStudio.flipToBack") : t("nfcStudio.flipToFront")}</span>
        </button>
      </div>

      {card.isEnabled === false && (
        <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300 flex items-center gap-1.5 font-semibold">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>
            {l(
              "تنبيه: البطاقة موقوفة حالياً — لن توجّه الزوار عند المسح حتى تفعيلها.",
              "Warning: card link is currently disabled and won't redirect until enabled.",
              "Attention : la carte est désactivée et ne redirigera pas tant qu'elle n'est pas activée."
            )}
          </span>
        </div>
      )}

      <div className="flex justify-center py-1">
        <div
          className="relative overflow-hidden"
          style={{ width: `${Math.round(naturalW * scale)}px`, height: `${Math.round(naturalH * scale)}px` }}
        >
          <div
            style={{
              ...activeStyle,
              width: `${naturalW}px`,
              height: `${naturalH}px`,
              transform: `scale(${scale})`,
              transformOrigin: direction === "rtl" ? "top right" : "top left",
            }}
            className={`absolute top-0 start-0 ${shape.radiusClass} border shadow-lg overflow-hidden flex flex-col justify-between ${
              activeFace.isOverridden ? "" : `${material.bgClass} ${material.textClass}`
            } ${material.borderClass}`}
          >
            {face === "front" ? (
              <CardFrontFace card={card} material={material} isVertical={isVertical} />
            ) : (
              <CardBackFace
                card={card}
                material={material}
                qrMarkup={liveQrSvg || card.qrSvgMarkup}
                barcodeSvg={barcodeSvg}
                isVertical={isVertical}
              />
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 text-[10px] font-mono text-on-surface-variant bg-surface-container rounded-lg px-2.5 py-1.5 border border-outline-variant/15">
        <Link2 className="w-3 h-3 text-primary shrink-0" />
        <span className="px-1.5 py-0.5 rounded bg-primary/15 text-primary font-sans font-bold shrink-0">
          {targetModeLabel}
        </span>
        <span className="truncate text-primary" dir="ltr">{programmedUrl}</span>
      </div>
    </div>
  );
}
