"use client";

import React from "react";
import { AiCopilotSettingsCard } from "./ai/AiCopilotSettingsCard";
import { CreatorWebhooksCard } from "./profile/CreatorWebhooksCard";
import { SocialAutoDmCard } from "@/features/social-commerce/components/SocialAutoDmCard";

export function AiAndWebhooksTab() {
  return (
    <section className="space-y-6">
      <AiCopilotSettingsCard />
      <SocialAutoDmCard />
      <CreatorWebhooksCard />
    </section>
  );
}
