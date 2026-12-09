import type { PartnerOffer } from "@/lib/schemas/partner";

/**
 * Partenaires confirmés par Emmanuel le 9 décembre 2026.
 * Noms seulement : aucun logo n'est publié ici. Le fichier PNG de Kratos Pay
 * déjà utilisé sur la carte du meetup n'est pas un SVG/WebP autorisé pour
 * cette vitrine (voir `src/lib/partners/logo.ts`).
 *
 * Ne pas ajouter : CodingHQ, BGFIBank, ADSNET, la délégation de l'Union
 * européenne, l'ambassade d'Israël, Orange Digital Center, ni le club GÎT
 * de l'ENSPD (non confirmé).
 */
export type Partner = {
  name: string;
  city?: string;
  sector?: string;
  href?: string;
  offers: readonly PartnerOffer[];
  logoAuthorization: string;
  logo?: string;
  note: string;
  noteEn: string;
};

export const partners: readonly Partner[] = [
  {
    name: "Kratos Pay",
    offers: [],
    logoAuthorization: "",
    note: "Partenaire principal du Grok Bot Meetup Douala.",
    noteEn: "Lead partner of Grok Bot Meetup Douala.",
  },
  {
    name: "KmerHosting",
    offers: [],
    logoAuthorization: "",
    note: "Partenaire lots du Grok Bot Meetup Douala : un an d'hébergement.",
    noteEn: "Prize partner of Grok Bot Meetup Douala: one year of hosting.",
  },
  {
    name: "ITSS",
    href: "https://www.itsscm.org",
    offers: [],
    logoAuthorization: "",
    note: "Partenaire du Grok Bot Meetup Douala. Stand et présentation sur place.",
    noteEn: "Partner of Grok Bot Meetup Douala. A booth and a talk on site.",
  },
  {
    name: "O'Botama",
    offers: [],
    logoAuthorization: "",
    note: "Partenaire communauté du Grok Bot Meetup Douala. L'Atelier d'Innovation Collaboratif.",
    noteEn: "Community partner of Grok Bot Meetup Douala. L'Atelier d'Innovation Collaboratif.",
  },
  {
    name: "IndabaX Cameroon",
    offers: [],
    logoAuthorization: "",
    note: "Partenaire communauté du Grok Bot Meetup Douala.",
    noteEn: "Community partner of Grok Bot Meetup Douala.",
  },
  {
    name: "Opus Krypto",
    offers: [],
    logoAuthorization: "",
    note: "Partenaire.",
    noteEn: "Partner.",
  },
  {
    name: "MAXA Tech Solutions",
    offers: [],
    logoAuthorization: "",
    note: "Partenaire.",
    noteEn: "Partner.",
  },
  {
    name: "Crafti Studio",
    offers: [],
    logoAuthorization: "",
    note: "Partenaire.",
    noteEn: "Partner.",
  },
];
