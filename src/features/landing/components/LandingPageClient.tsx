"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { LandingHeader } from "./LandingHeader";
import { HeroSection } from "./HeroSection";
import { PhoneMockup } from "./PhoneMockup";
import { PartnersMarqueeSection } from "./PartnersMarqueeSection";
import { FeaturesSection } from "./FeaturesSection";
import { TemplateGallerySection } from "./TemplateGallerySection";
import { HowItWorksSection } from "./HowItWorksSection";
import { PricingBannerSection } from "./PricingBannerSection";
import { TestimonialsSection } from "./TestimonialsSection";
import { FaqSection } from "./FaqSection";
import { GiantCtaSection } from "./GiantCtaSection";
import { LandingFooter } from "./LandingFooter";

export function LandingPageClient() {
  const { direction } = useTranslation();

  return (
    <div
      className="min-h-screen flex flex-col bg-surface text-on-surface selection:bg-primary-container selection:text-on-primary-container"
      dir={direction}
    >
      <LandingHeader />

      <main className="w-full pt-20 bg-surface-container-lowest flex-1">
        <HeroSection />
        <PhoneMockup />
        <PartnersMarqueeSection />
        <FeaturesSection />
        <TemplateGallerySection />
        <HowItWorksSection />
        <PricingBannerSection />
        <TestimonialsSection />
        <FaqSection />
        <GiantCtaSection />
      </main>

      <LandingFooter />
    </div>
  );
}
