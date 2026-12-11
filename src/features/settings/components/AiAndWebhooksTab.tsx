"use client";

import React from "react";
import { AiCopilotSettingsCard } from "./ai/AiCopilotSettingsCard";
import { WhatsAppSettingsCard } from "./ai/WhatsAppSettingsCard";
import { CreatorWebhooksCard } from "./profile/CreatorWebhooksCard";
import { SocialAutoDmCard } from "@/features/social-commerce";

export function AiAndWebhooksTab() {
  return (
    <section className="space-y-6">
      <AiCopilotSettingsCard />
      <WhatsAppSettingsCard />
      <SocialAutoDmCard />
      <CreatorWebhooksCard />
    </section>
  );
}
