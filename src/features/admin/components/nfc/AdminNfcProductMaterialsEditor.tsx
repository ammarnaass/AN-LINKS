"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import type {
  NfcMaterialProductConfig,
  NfcProductConfig,
  NfcProductOrientationKey,
  NfcProductShapeKey,
} from "@/shared/types/nfc-product-config.types";

const SHAPES: NfcProductShapeKey[] = ["rounded", "pill", "sharp"];
const ORIENTATIONS: NfcProductOrientationKey[] = ["horizontal", "vertical"];

interface AdminNfcProductMaterialsEditorProps {
  config: NfcProductConfig;
  onChange: (next: NfcProductConfig) => void;
}

export function AdminNfcProductMaterialsEditor({
  config,
  onChange,
}: AdminNfcProductMaterialsEditorProps) {
  const { t } = useTranslation();

  const toggleShape = (shape: NfcProductShapeKey) => {
    const exists = config.allowedShapes.includes(shape);
    if (exists && config.allowedShapes.length <= 1) return;
    const allowedShapes = exists
      ? config.allowedShapes.filter((s) => s !== shape)
      : [...config.allowedShapes, shape];
    onChange({ ...config, allowedShapes });
  };

  const toggleOrientation = (orient: NfcProductOrientationKey) => {
    const exists = config.allowedOrientations.includes(orient);
    if (exists && config.allowedOrientations.length <= 1) return;
    const allowedOrientations = exists
      ? config.allowedOrientations.filter((o) => o !== orient)
      : [...config.allowedOrientations, orient];
    onChange({ ...config, allowedOrientations });
  };

  const enabledMatCount = config.materials.filter((m) => m.isEnabled).length;
  const patchMaterial = (key: NfcMaterialProductConfig["key"], patch: Partial<NfcMaterialProductConfig>) => {
    if (patch.isEnabled === false && enabledMatCount <= 1) return;
    onChange({
      ...config,
      materials: config.materials.map((m) => (m.key === key ? { ...m, ...patch } : m)),
    });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-2.5">
          <h4 className="text-xs font-bold text-on-surface">{t("admin.nfcProduct.shapesTitle")}</h4>
          <div className="flex flex-wrap gap-2">
            {SHAPES.map((s) => {
              const active = config.allowedShapes.includes(s);
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggleShape(s)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    active
                      ? "bg-primary/15 border-primary text-primary"
                      : "bg-surface-container border-outline-variant/25 text-on-surface-variant"
                  }`}
                >
                  {t(`nfcStudio.shapes.${s}`)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-2.5">
          <h4 className="text-xs font-bold text-on-surface">{t("admin.nfcProduct.orientationsTitle")}</h4>
          <div className="flex flex-wrap gap-2">
            {ORIENTATIONS.map((o) => {
              const active = config.allowedOrientations.includes(o);
              return (
                <button
                  key={o}
                  type="button"
                  onClick={() => toggleOrientation(o)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    active
                      ? "bg-primary/15 border-primary text-primary"
                      : "bg-surface-container border-outline-variant/25 text-on-surface-variant"
                  }`}
                >
                  {o === "horizontal" ? t("nfcStudio.orientHorizontal") : t("nfcStudio.orientVertical")}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-3">
        <h4 className="text-xs font-bold text-on-surface">{t("admin.nfcProduct.materialsTitle")}</h4>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {config.materials.map((mat) => (
            <div
              key={mat.key}
              className={`p-3 rounded-xl border space-y-2.5 ${
                mat.isEnabled
                  ? "bg-surface-container border-outline-variant/25"
                  : "bg-surface-container/40 border-outline-variant/15 opacity-75"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-bold text-on-surface">{mat.key}</span>
                <div className="flex items-center gap-2">
                  <label className="text-[11px] text-on-surface-variant flex items-center gap-1">
                    <span>{t("admin.nfcProduct.surcharge")} ({config.referenceCurrency})</span>
                    <input
                      type="number"
                      min={0}
                      max={50000}
                      step="0.01"
                      value={mat.surcharge}
                      onChange={(e) => patchMaterial(mat.key, { surcharge: Number(e.target.value) || 0 })}
                      className="w-20 px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/30 text-xs font-mono text-on-surface"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => patchMaterial(mat.key, { isEnabled: !mat.isEnabled })}
                    disabled={mat.isEnabled && enabledMatCount <= 1}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer disabled:opacity-40 ${
                      mat.isEnabled ? "bg-emerald-500/15 text-emerald-400" : "bg-error/15 text-error"
                    }`}
                  >
                    {mat.isEnabled ? t("admin.nfcProduct.enabled") : t("admin.nfcProduct.disabled")}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  value={mat.labelAr}
                  onChange={(e) => patchMaterial(mat.key, { labelAr: e.target.value })}
                  placeholder="AR"
                  className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
                />
                <input
                  value={mat.labelEn}
                  onChange={(e) => patchMaterial(mat.key, { labelEn: e.target.value })}
                  placeholder="EN"
                  className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
                />
                <input
                  value={mat.labelFr}
                  onChange={(e) => patchMaterial(mat.key, { labelFr: e.target.value })}
                  placeholder="FR"
                  className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
