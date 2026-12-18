import type { FeaturesPageContent } from "./types";

export const featuresPageFr: FeaturesPageContent = {
  hero: {
    badge: "Écosystème complet de liens bio",
    titlePrefix: "Chaque outil pour transformer votre audience en ",
    titleHighlight: "clients et abonnés fidèles",
    subtitle:
      "Nous avons conçu AN LINKS pour dépasser la simple liste de liens et devenir un centre de commande interactif qui stimule vos ventes, protège vos liens et fournit des analyses fiables.",
  },
  detailedFeatures: [
    {
      id: "link-sentinel",
      title: "Sentinelle des liens (Link Sentinel)",
      subtitle: "Protection proactive de vos liens 24/7",
      description:
        "Vérification périodique automatique de tous vos liens avec alertes instantanées en cas de panne pour ne perdre ni trafic ni ventes.",
      badge: "Surveillance continue",
      metrics: "Vérification périodique",
      colorClass: "text-amber-400 bg-amber-400/10",
    },
    {
      id: "digital-commerce",
      title: "Vente de produits numériques et rendez-vous",
      subtitle: "Transformez votre page bio en boutique complète",
      description:
        "Vendez e-books, modèles, formations ou consultations 1:1 avec encaissement local et international sans friction.",
      badge: "Commerce numérique",
      metrics: "Boutique numérique",
      colorClass: "text-primary bg-primary/10",
    },
    {
      id: "utm-analytics",
      title: "Analyses approfondies sans bots",
      subtitle: "Des clics réels pour de meilleures décisions marketing",
      description:
        "Moteur statistique qui filtre automatiquement les robots d'Instagram et TikTok pour afficher les visites authentiques et sources UTM.",
      badge: "Filtrage des bots",
      metrics: "Données réelles",
      colorClass: "text-tertiary bg-tertiary/10",
    },
    {
      id: "bento-customization",
      title: "Design Bento vitré et identité sur mesure",
      subtitle: "Tendances modernes avec support natif RTL et LTR",
      description:
        "Modèles Bento sombres et clairs alliant verre lumineux et typographie soignée (IBM Plex Sans & Cairo) avec contrôle total.",
      badge: "Identité premium",
      metrics: "Thèmes variés",
      colorClass: "text-secondary bg-secondary/10",
    },
    {
      id: "smart-scheduling",
      title: "Planification intelligente et ciblage géo",
      subtitle: "Affichez le bon lien au bon visiteur au bon moment",
      description:
        "Programmez les dates de publication de vos liens selon vos campagnes et redirigez par pays ou appareil (iOS/Android).",
      badge: "Ciblage précis",
      metrics: "Routage dynamique",
      colorClass: "text-emerald-400 bg-emerald-400/10",
    },
    {
      id: "dynamic-qr",
      title: "Codes QR dynamiques personnalisables",
      subtitle: "Votre passerelle du monde physique vers votre page",
      description:
        "Créez un code QR professionnel pour cartes de visite et emballages tout en pouvant modifier la destination sans réimprimer.",
      badge: "Partage instantané",
      metrics: "Export HD",
      colorClass: "text-cyan-400 bg-cyan-400/10",
    },
    {
      id: "custom-domain",
      title: "Domaine personnalisé et SEO",
      subtitle: "Affirmez votre marque de façon indépendante",
      description:
        "Connectez votre propre domaine (links.votremarque.com) avec certificat SSL automatique et balises OpenGraph et SEO.",
      badge: "Domaine pro",
      metrics: "SSL automatique",
      colorClass: "text-indigo-400 bg-indigo-400/10",
    },
    {
      id: "tracking-pixels",
      title: "Pixels publicitaires et reciblage",
      subtitle: "Optimisez le retour de vos campagnes publicitaires",
      description:
        "Connectez Meta Pixel, TikTok Pixel et Google Analytics en un clic pour bâtir des audiences qualifiées.",
      badge: "Croissance avancée",
      metrics: "Connexion en 1 clic",
      colorClass: "text-pink-400 bg-pink-400/10",
    },
  ],
};
