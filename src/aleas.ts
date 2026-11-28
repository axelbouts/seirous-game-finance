import type { Choc } from "./types";

/**
 * Aléas annuels (spécification, section 5). Tirage pseudo-aléatoire déterministe à partir d'une
 * graine : la même graine rejoue la même partie (mode classe, défi du jour, tests).
 *
 * Probabilités : fréquences observées en France sur 1995-2025, arrondies (hypothèses à valider).
 */
export interface Alea {
  id: string;
  libelle: string;
  description: string;
  /** Probabilité annuelle. */
  probabilite: number;
  /** Précédents historiques qui fondent la probabilité. */
  precedents: string;
  effet: Omit<Choc, "annee">;
}

export const ALEAS: readonly Alea[] = [
  {
    id: "recession",
    libelle: "Récession",
    description: "La croissance plonge de 2,5 points : les recettes reculent et le déficit se creuse.",
    probabilite: 0.07,
    precedents: "2009, 2020",
    effet: { croissancePts: -2.5 },
  },
  {
    id: "reprise",
    libelle: "Reprise plus forte que prévu",
    description: "La croissance dépasse la prévision de 0,7 point.",
    probabilite: 0.07,
    precedents: "1998-2000, 2017",
    effet: { croissancePts: 0.7 },
  },
  {
    id: "taux",
    libelle: "Tension sur les dettes souveraines",
    description: "Les taux à 10 ans montent d'un point, durablement. Le coût de la dette suit à mesure du refinancement.",
    probabilite: 0.07,
    precedents: "2011, 2022",
    effet: { tauxMarchePts: 1 },
  },
  {
    id: "detente",
    libelle: "Détente des taux",
    description: "La politique monétaire s'assouplit : les taux à 10 ans baissent d'un demi-point.",
    probabilite: 0.05,
    precedents: "2014-2016, 2019",
    effet: { tauxMarchePts: -0.5 },
  },
  {
    id: "energie",
    libelle: "Flambée des prix de l'énergie",
    description: "L'activité ralentit et un bouclier tarifaire coûte 0,5 point de PIB cette année.",
    probabilite: 0.07,
    precedents: "2008, 2022",
    effet: { croissancePts: -0.5, soldePts: -0.5 },
  },
  {
    id: "defense",
    libelle: "Hausse durable de l'effort de défense",
    description: "Le contexte international impose 0,2 point de PIB de dépenses militaires en plus, chaque année.",
    probabilite: 0.05,
    precedents: "2015, 2022-2025",
    effet: { soldePermanentPts: -0.2 },
  },
  {
    id: "climat",
    libelle: "Catastrophe climatique",
    description: "Sécheresse ou inondations : reconstruction et pertes agricoles coûtent 0,2 point de PIB.",
    probabilite: 0.05,
    precedents: "2003, 2022, 2026",
    effet: { croissancePts: -0.2, soldePts: -0.2 },
  },
];

export interface Evenement {
  annee: number;
  alea: Alea;
}

/** Générateur pseudo-aléatoire mulberry32 : rapide, déterministe, suffisant pour un jeu. */
export function generateur(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tire les événements de chaque année : chaque aléa est tiré indépendamment. */
export function tirerAleas(graine: number, annees: number[], catalogue: readonly Alea[] = ALEAS): Evenement[] {
  const hasard = generateur(graine);
  const evenements: Evenement[] = [];
  for (const annee of annees) {
    for (const alea of catalogue) {
      if (hasard() < alea.probabilite) evenements.push({ annee, alea });
    }
  }
  return evenements;
}

export function chocsDepuisEvenements(evenements: Evenement[]): Choc[] {
  return evenements.map((e) => ({ annee: e.annee, ...e.alea.effet }));
}
