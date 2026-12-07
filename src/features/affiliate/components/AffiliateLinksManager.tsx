"use client";

import React, { useEffect, useState } from "react";
import { Link2, Plus, Copy, Check, Loader2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AffiliateLinkDTO } from "../types/creator-affiliate.types";

export function AffiliateLinksManager() {
  const { t, direction } = useTranslation();
  const [links, setLinks] = useState<AffiliateLinkDTO[]>([]);
  const [creatorUsername, setCreatorUsername] = useState("");
  const [affiliateCode, setAffiliateCode] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/affiliate/links")
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!active) return;
        if (r.ok && d?.success) {
          setLinks(d.links || []);
        } else {
          setError(d?.error || t("affiliate.loadLinksError"));
        }
      })
      .catch(() => {
        if (active) setError(t("affiliate.loadLinksNetworkError"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/affiliate/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ creatorUsername, affiliateCode, targetType: "BIO" }),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok || !d?.success) {
        setError(d?.error || t("affiliate.createLinkError"));
        return;
      }
      setLinks((prev) => [d.link, ...prev]);
      setCreatorUsername("");
      setAffiliateCode("");
    } catch {
      setError(t("affiliate.networkError"));
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = (id: string, url: string) => {
    navigator.clipboard.writeText(url).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div dir={direction} className="p-6 rounded-3xl bg-surface-container-low border border-outline-variant/30 space-y-5">
      <div className="flex items-center gap-3 border-b border-outline-variant/20 pb-4">
        <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
          <Link2 className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-base font-bold text-on-surface">{t("affiliate.linksTitle")}</h3>
          <p className="text-xs text-on-surface-variant">{t("affiliate.linksSubtitle")}</p>
        </div>
      </div>

      {error && <div className="p-3 rounded-xl bg-error/10 text-error text-xs font-semibold">{error}</div>}

      <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <input
          type="text"
          required
          aria-label={t("affiliate.creatorUsernamePlaceholder")}
          value={creatorUsername}
          onChange={(e) => setCreatorUsername(e.target.value)}
          placeholder={t("affiliate.creatorUsernamePlaceholder")}
          dir="ltr"
          className="px-3.5 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface font-mono"
        />
        <input
          type="text"
          required
          aria-label={t("affiliate.codePlaceholder")}
          value={affiliateCode}
          onChange={(e) => setAffiliateCode(e.target.value.toUpperCase())}
          placeholder={t("affiliate.codePlaceholder")}
          dir="ltr"
          className="px-3.5 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface font-mono uppercase"
        />
        <button type="submit" disabled={creating} className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold flex items-center justify-center gap-1.5 cursor-pointer">
          {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          <span>{t("affiliate.createLinkBtn")}</span>
        </button>
      </form>

      <div className="space-y-2.5">
        {loading ? (
          <div className="py-6 flex justify-center"><Loader2 className="w-4 h-4 animate-spin text-primary" /></div>
        ) : links.length === 0 ? (
          <p className="text-xs text-on-surface-variant text-center py-6">{t("affiliate.noLinksYet")}</p>
        ) : (
          links.map((l) => {
            const fallbackOrigin = typeof window !== "undefined" ? window.location.origin : "";
            const url = l.referralUrl || `${fallbackOrigin}/ref/${l.affiliateCode}`;
            return (
              <div key={l.id} className="p-3.5 rounded-2xl bg-surface-container border border-outline-variant/20 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-black text-primary">{l.affiliateCode}</span>
                    <span className="text-on-surface-variant">
                      {t("affiliate.statsLine", { clicks: l.clicksCount, conversions: l.conversionsCount })}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-on-surface-variant" dir="ltr">{url}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono font-black text-emerald-500">{l.totalEarnedSar} SAR</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(l.id, url)}
                    className="px-3 py-1.5 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-bold flex items-center gap-1 cursor-pointer"
                  >
                    {copiedId === l.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === l.id ? t("common.copied") : t("affiliate.copyLinkBtn")}</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
