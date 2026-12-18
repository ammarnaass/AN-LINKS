export type LandingSectionId =
  | "features"
  | "live-demos"
  | "pricing"
  | "faq";

export interface LandingNavLinkItem {
  id: LandingSectionId;
  href: string;
  labelKey: string;
}

export const LANDING_SECTION_LINKS: LandingNavLinkItem[] = [
  { id: "features", href: "/#features", labelKey: "nav.features" },
  { id: "live-demos", href: "/#live-demos", labelKey: "nav.liveDemos" },
  { id: "pricing", href: "/#pricing", labelKey: "nav.pricing" },
  { id: "faq", href: "/#faq", labelKey: "nav.faq" },
];
