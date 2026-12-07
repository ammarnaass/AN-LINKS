import type { Locale } from "@/shared/i18n/types/i18n.types";

export interface BioAgentMessage {
  role: "user" | "assistant";
  content: string;
}

export interface BioAgentActionCard {
  type: "APPOINTMENT" | "PRODUCT" | "LINK";
  id: string;
  title: string;
  subtitle?: string;
  price?: number;
  currency?: string;
  url?: string;
}

export interface BioAgentResponse {
  reply: string;
  intent: "APPOINTMENT" | "PRODUCT" | "LINK" | "ABOUT" | "GENERAL";
  actions: BioAgentActionCard[];
}

export interface QueryBioAgentInput {
  username: string;
  message: string;
  history?: BioAgentMessage[];
  locale?: Locale | string | null;
}
