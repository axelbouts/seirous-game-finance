import type { Parametres } from "./types";

/**
 * Valeurs par défaut : hypothèses de travail (spécification, section 5),
 * à caler par le comité scientifique sur la littérature (Trésor, OFCE, BdF, FMI).
 */
export const PARAMETRES_DEFAUT: Parametres = {
  multiplicateurs: {
    // 0,8 la 1re année, décroissant.
    depense: { impact: 0.8, persistance: 0.6 },
    menages: { impact: 0.5, persistance: 0.6 },
    // Plus faible à court terme, mais persistant (effet sur l'investissement).
    entreprises: { impact: 0.4, persistance: 0.9 },
  },
  semiElasticiteSolde: 0.55,
  // Maturité moyenne de la dette ≈ 8,5 ans.
  partRefinancement: 1 / 8.5,
  // Ordres de grandeur type Laubach (2009) : ~25 pb par point de déficit, ~3 pb par point de dette.
  primeParPointDeficit: 0.25,
  primeParPointDette: 0.03,
  primeParDegradation: 0.002,
  // Une dégradation par tranche de 3 points de dette au-dessus de la trajectoire annoncée.
  paliersDegradation: 0.03,
  // Écart OAT-Bund de 70 pb au 1er janvier 2026 (Rapport sur la dette des APU, PLF 2027).
  spreadReference: 0.007,
};

/** Plages autorisées en mode expert (bornes incluses). */
export const PLAGES_EXPERT = {
  "multiplicateurs.depense.impact": [0.3, 1.5],
  "multiplicateurs.menages.impact": [0.2, 1.0],
  "multiplicateurs.entreprises.impact": [0.1, 0.8],
} as const;
