import type { LandingTemplate } from "../types/landing-templates.types";
import { templatesAr } from "./i18n/landing-templates-data";

export type {
  LandingTemplate,
  LandingTemplateLink,
  LocalizedTemplateGallery,
} from "../types/landing-templates.types";

export const LANDING_TEMPLATES: LandingTemplate[] = templatesAr.templates;
