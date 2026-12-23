import { templatesAr } from "./i18n/landing-templates-data";

export interface LandingTemplateLink {
  title: string;
  subtitle?: string;
  icon: string;
  color?: string;
  badge?: string;
}

export interface LandingTemplate {
  id: string;
  category: "creator" | "store" | "podcast" | "writer";
  categoryName: string;
  creatorName: string;
  handle: string;
  role?: string;
  avatarUrl: string;
  bio: string;
  url: string;
  links: LandingTemplateLink[];
}

export const LANDING_TEMPLATES: LandingTemplate[] = templatesAr.templates;
