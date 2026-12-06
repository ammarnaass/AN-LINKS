import type { FeaturesPageContent } from "./types";

export const featuresPageEn: FeaturesPageContent = {
  hero: {
    badge: "Complete Link-in-Bio Ecosystem",
    titlePrefix: "Every tool you need to turn your audience into ",
    titleHighlight: "loyal customers and followers",
    subtitle:
      "We built AN LINKS to go far beyond a simple list of links — becoming an interactive command center that boosts your sales, protects your links, and delivers accurate analytics.",
  },
  comparison: {
    badge: "Side-by-Side Comparison",
    title: "Why creators choose AN LINKS over global alternatives",
    subtitle:
      "A clear leap in usability, page speed, and localization built specifically for modern creators and businesses.",
    colFeature: "Capability & Criteria",
    colAnLinks: "AN LINKS",
  },
  detailedFeatures: [
    {
      id: "link-sentinel",
      title: "Smart Link Sentinel",
      subtitle: "Proactive 24/7 protection for every destination",
      description:
        "Automated periodic link health checks with instant email and dashboard alerts whenever a link breaks so you never lose traffic or sales.",
      badge: "24/7 Monitoring",
      metrics: "99.9% Accuracy",
      colorClass: "text-amber-400 bg-amber-400/10",
    },
    {
      id: "digital-commerce",
      title: "Digital Products & 1:1 Bookings",
      subtitle: "Turn your bio page into a full storefront",
      description:
        "Sell ebooks, templates, courses, or paid 1:1 consultations with seamless local and international checkout support.",
      badge: "Digital Commerce",
      metrics: "+40% Sales",
      colorClass: "text-primary bg-primary/10",
    },
    {
      id: "utm-analytics",
      title: "Bot-Free Deep Analytics",
      subtitle: "Real visitor clicks for smarter marketing decisions",
      description:
        "Analytics engine that automatically filters Instagram and TikTok in-app crawlers, surfacing genuine visits and UTM attribution.",
      badge: "Verified Data",
      metrics: "100% Bot-Filtered",
      colorClass: "text-tertiary bg-tertiary/10",
    },
    {
      id: "bento-customization",
      title: "Glassmorphic Bento & Custom Identity",
      subtitle: "Modern global aesthetics with native RTL/LTR support",
      description:
        "Dark and light bento templates combining luminous glass surfaces and curated typography (IBM Plex Sans & Cairo) with full style control.",
      badge: "Signature Design",
      metrics: "9+ Curated Themes",
      colorClass: "text-secondary bg-secondary/10",
    },
    {
      id: "smart-scheduling",
      title: "Smart Scheduling & Geo Routing",
      subtitle: "Show the right link to the right visitor at the right time",
      description:
        "Schedule link start and end windows for launches, and route visitors dynamically by country or device (iOS/Android).",
      badge: "Precision Targeting",
      metrics: "Dynamic Routing",
      colorClass: "text-emerald-400 bg-emerald-400/10",
    },
    {
      id: "dynamic-qr",
      title: "Customizable Dynamic QR Codes",
      subtitle: "Bridge physical touchpoints to your digital hub",
      description:
        "Generate branded QR codes for business cards, packaging, and print media with destinations you can update anytime without reprinting.",
      badge: "Instant Share",
      metrics: "Hi-Res Export",
      colorClass: "text-cyan-400 bg-cyan-400/10",
    },
    {
      id: "custom-domain",
      title: "Custom Domains & SEO Controls",
      subtitle: "Own your standalone brand presence",
      description:
        "Connect your own domain (links.yourbrand.com) with automatic SSL certificates, OpenGraph previews, and SEO metadata.",
      badge: "Pro Branding",
      metrics: "Auto SSL",
      colorClass: "text-indigo-400 bg-indigo-400/10",
    },
    {
      id: "tracking-pixels",
      title: "Ad Pixels & Retargeting Tools",
      subtitle: "Build custom audiences and maximize ad ROI",
      description:
        "Connect Meta Pixel, TikTok Pixel, and Google Analytics in seconds to track conversions and retarget engaged visitors.",
      badge: "Growth Stack",
      metrics: "1-Click Setup",
      colorClass: "text-pink-400 bg-pink-400/10",
    },
  ],
  comparisonRows: [
    {
      feature: "Native Multilingual & RTL/LTR Support",
      rawabet: "100% native RTL & LTR typography",
      linktree: "Limited; relies on browser translation",
      beacons: "Broken layout for RTL scripts",
    },
    {
      feature: "Automated Link Checker (Link Sentinel)",
      rawabet: "Built-in with instant broken-link alerts",
      linktree: "Not available",
      beacons: "Not available",
    },
    {
      feature: "Local Payment Methods (Mada, Apple Pay)",
      rawabet: "Direct regional & global payouts",
      linktree: "Limited to Stripe & PayPal",
      beacons: "High cross-border conversion fees",
    },
    {
      feature: "Bot Filtering in Click Analytics",
      rawabet: "Real-time filtering of social crawlers",
      linktree: "Counts bot hits as real visits",
      beacons: "Inflated approximate metrics",
    },
    {
      feature: "Page Load & Edge Response Speed",
      rawabet: "Under 80ms on regional edge nodes",
      linktree: "350ms - 800ms from US origins",
      beacons: "Heavy client script overhead",
    },
  ],
};
