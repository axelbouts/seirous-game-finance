/**
 * Conventions du moteur :
 * - les ratios sont des fractions du PIB (0.054 = 5,4 % du PIB) ;
 * - les montants sont en milliards d'euros courants (Md€) ;
 * - un solde négatif est un déficit ;
 * - une mesure positive améliore le solde ex ante (économie ou hausse de prélèvement).
 */

/** Canal macroéconomique par lequel une mesure agit sur l'activité. */
export type Canal = "depense" | "menages" | "entreprises";

export type LevierId =
  // Recettes
  | "impot_revenu"
  | "tva"
  | "impot_societes"
  | "csg_cotisations"
  | "patrimoine"
  | "niches"
  | "fiscalite_ecologique"
  // Dépenses
  | "retraites"
  | "sante_ondam"
  | "masse_salariale"
  | "collectivites"
  | "regalien"
  | "aides_transferts";

export interface Levier {
  id: LevierId;
  libelle: string;
  famille: "recettes" | "depenses";
  canal: Canal;
}

/** Mesure du joueur : montant ex ante par année, en Md€, niveau (pas flux cumulé). */
export interface Mesure {
  levier: LevierId;
  montants: Partial<Record<number, number>>;
}

/** Choc exogène (événement de l'année). Les deux effets sont permanents (chocs de niveau). */
export interface Choc {
  annee: number;
  /** Variation du taux de marché à 10 ans, en points (1 = +1 point). */
  tauxMarchePts?: number;
  /** Choc sur la croissance réelle de l'année, en points (−1 = −1 point). */
  croissancePts?: number;
}

export interface ProfilMultiplicateur {
  /** Multiplicateur l'année de la mesure. */
  impact: number;
  /** Persistance : multiplicateur à l'âge a = impact × persistance^a. */
  persistance: number;
}

export interface Parametres {
  multiplicateurs: Record<Canal, ProfilMultiplicateur>;
  /** Semi-élasticité du solde à l'écart de production (0,55 pour la France). */
  semiElasticiteSolde: number;
  /** Part de la dette refinancée chaque année (≈ 1 / maturité moyenne). */
  partRefinancement: number;
  /** Prime de risque, en points de taux, par point de déficit (année précédente). */
  primeParPointDeficit: number;
  /** Prime de risque, en points de taux, par point de dette (année précédente). */
  primeParPointDette: number;
}

export interface AnneeMillesime {
  annee: number;
  croissanceReelle: number;
  deflateur: number;
  soldePublic: number;
  chargeInterets: number;
  dette: number;
  tauxOat10: number;
  statut: string;
}

export interface Millesime {
  nom: string;
  sources: string[];
  initial: { annee: number; pibNominal: number; dette: number; soldePublic: number };
  annees: AnneeMillesime[];
}

/** Scénario de référence prêt pour le calcul (dérivé du millésime). */
export interface AnneeReference extends AnneeMillesime {
  croissanceNominale: number;
  pibNominal: number;
  soldePrimaire: number;
  tauxApparent: number;
  stockFlux: number;
}

export interface ResultatAnnee {
  annee: number;
  pibNominal: number;
  /** Écart de niveau de PIB à la référence (−0.004 = PIB 0,4 % plus bas). */
  ecartPib: number;
  croissanceNominale: number;
  tauxApparent: number;
  tauxMarche: number;
  chargeInterets: number;
  soldePrimaire: number;
  soldePublic: number;
  dette: number;
  ecartIG: number;
  soldePrimaireStabilisant: number;
  /** Effet ex ante des mesures sur le solde. */
  effetBrut: number;
  /** Effet effectif sur le solde, après effets de second tour (vs référence). */
  effetNet: number;
}
