"use client";

import React from "react";
import { FeaturesHeader } from "./features/FeaturesHeader";
import { BrokenLinkCard } from "./features/BrokenLinkCard";
import { ArabicTypographyCard } from "./features/ArabicTypographyCard";
import { AnalyticsCard } from "./features/AnalyticsCard";
import { InstantCommerceCard } from "./features/InstantCommerceCard";
import { DynamicQrCard } from "./features/DynamicQrCard";

export function FeaturesSection() {
  return (
    <section id="features" className="w-full py-24 px-6 lg:px-12 bg-surface-container-lowest relative">
      <div className="max-w-7xl mx-auto flex flex-col gap-16">
        <FeaturesHeader />
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-12 gap-6">
          <BrokenLinkCard />
          <ArabicTypographyCard />
          <AnalyticsCard />
          <InstantCommerceCard />
          <DynamicQrCard />
        </div>
      </div>
    </section>
  );
}
