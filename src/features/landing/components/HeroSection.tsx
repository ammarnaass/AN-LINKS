"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { sanitizeClaimUsername } from "../validators/claim.validator";
import { HeroSectionProps } from "../types/landing.types";
import { HeroBadgeHeader } from "./hero/HeroBadgeHeader";
import { HeroClaimForm } from "./hero/HeroClaimForm";
import { HeroProofRow } from "./hero/HeroProofRow";

export function HeroSection({ onOpenAuth }: HeroSectionProps = {}) {
  const [handle, setHandle] = useState("");
  let router: ReturnType<typeof useRouter> | null = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    router = useRouter();
  } catch {
    router = null;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = sanitizeClaimUsername(handle);
    if (onOpenAuth && result.isValid) {
      onOpenAuth("claim", result.username);
    }
    if (router) {
      router.push(result.targetUrl);
    } else if (typeof window !== "undefined") {
      window.location.href = result.targetUrl;
    }
  };

  const displayHandle = handle.trim() ? handle.toLowerCase().replace(/[^a-z0-9_-]/g, "") : "yourname";

  return (
    <section className="relative w-full pt-10 pb-16 lg:pt-16 lg:pb-24 px-6 lg:px-12 flex flex-col items-center justify-center text-on-surface">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[680px] h-[400px] bg-primary-container/15 rounded-full blur-[120px] pointer-events-none -z-10" />
      <div className="absolute top-1/3 right-1/4 w-[360px] h-[360px] bg-secondary-container/20 rounded-full blur-[100px] pointer-events-none -z-10" />
      <div className="absolute top-2/3 left-1/4 w-[280px] h-[280px] bg-tertiary-container/15 rounded-full blur-[90px] pointer-events-none -z-10" />

      <HeroBadgeHeader />
      <HeroClaimForm handle={handle} setHandle={setHandle} onSubmit={handleSubmit} />
      <HeroProofRow displayHandle={displayHandle} />
    </section>
  );
}
