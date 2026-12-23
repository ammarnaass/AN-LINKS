import { LandingTemplate } from "../templates-data";

export interface LocalizedTemplateGallery {
  tag: string;
  title: string;
  subtitle: string;
  note: string;
  cta: string;
  templates: LandingTemplate[];
}

export { templatesAr } from "./landing-templates-ar";
export { templatesEn } from "./landing-templates-en";
export { templatesFr } from "./landing-templates-fr";
