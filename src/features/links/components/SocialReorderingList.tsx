"use client";

import React from "react";
import { ArrowUp, ArrowDown } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { SocialItem } from "../types/links.types";
import type { NetworkConfig } from "../constants/default-networks";

/** Reorderable active social items sub-panel. */
export function SocialReorderingList({
  socials,
  networks,
  getNetName,
  onMove,
}: {
  socials: SocialItem[];
  networks: NetworkConfig[];
  getNetName: (net: NetworkConfig) => string;
  onMove: (idx: number, dir: "up" | "down") => void;
}) {
  const { t } = useTranslation();

  if (socials.length === 0) return null;

  return (
    <div className="space-y-1.5 pt-2 border-t border-outline-variant/20">
      {socials.map((s, idx) => {
        const matched = networks.find((n) => n.id === s.network);
        return (
          <div key={s.id} className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-surface-container text-xs">
            <span className="font-semibold">{matched ? getNetName(matched) : s.network}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onMove(idx, "up")}
                disabled={idx === 0}
                className="p-1 rounded hover:bg-surface-container-high disabled:opacity-30"
                aria-label={t("links.moveUpShort")}
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onMove(idx, "down")}
                disabled={idx === socials.length - 1}
                className="p-1 rounded hover:bg-surface-container-high disabled:opacity-30"
                aria-label={t("links.moveDownShort")}
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
