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
  /** Part de la population directement touchée (0-1). Hypothèse à publier. */
  touches: number;
  /** Visibilité de la mesure (0-1). Hypothèse à publier. */
  visibilite: number;
}

/** Mesure du joueur : montant ex ante par année, en Md€, niveau (pas flux cumulé). */
export interface Mesure {
  levier: LevierId;
  montants: Partial<Record<number, number>>;
}

/** Choc exogène (événement de l'année). Taux et croissance : chocs de niveau permanents. */
export interface Choc {
  annee: number;
  /** Variation du taux de marché à 10 ans, en points (1 = +1 point). */
  tauxMarchePts?: number;
  /** Choc sur la croissance réelle de l'année, en points (−1 = −1 point). */
  croissancePts?: number;
  /** Effet direct sur le solde de l'année seulement, en points de PIB (−0,5 = coût de 0,5 pt). */
  soldePts?: number;
  /** Effet direct sur le solde, durable à partir de l'année, en points de PIB. */
  soldePermanentPts?: number;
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
  /** Hausse du taux de marché par dégradation de note, en fraction (0.002 = +0,2 point). */
  primeParDegradation: number;
  /** Une dégradation par palier de dérive de la dette au-dessus de la trajectoire annoncée. */
  paliersDegradation: number;
  /** Écart OAT-Bund 10 ans de la trajectoire annoncée. */
  spreadReference: number;
}

export interface AnneeMillesime {
  annee: number;
  croissanceReelle: number;
  deflateur: number;
  soldePublic: number;
  chargeInterets?: number;
  dette?: number;
  stockFlux?: number;
  tauxOat10: number;
  statut: string;
  /** prevision : année du PLF ; objectif : trajectoire annoncée ; hypothese : prolongation. */
  nature?: "prevision" | "objectif" | "hypothese";
}

export interface Millesime {
  nom: string;
  sources: string[];
  initial: { annee: number; pibNominal: number; dette: number; soldePublic: number; chargeInterets: number; tauxApparent: number };
  annees: AnneeMillesime[];
}

/** Scénario de référence prêt pour le calcul (dérivé du millésime). */
export interface AnneeReference {
  annee: number;
  statut: string;
  croissanceReelle: number;
  deflateur: number;
  croissanceNominale: number;
  pibNominal: number;
  soldePublic: number;
  soldePrimaire: number;
  chargeInterets: number;
  tauxApparent: number;
  tauxOat10: number;
  stockFlux: number;
  dette: number;
}

export interface ResultatAnnee {
  annee: number;
  pibNominal: number;
  /** Écart de niveau de PIB à la référence (−0.004 = PIB 0,4 % plus bas). */
  ecartPib: number;
  croissanceReelle: number;
  croissanceNominale: number;
  tauxApparent: number;
  tauxMarche: number;
  /** Écart OAT-Bund 10 ans. */
  spread: number;
  /** Nombre cumulé de dégradations de note. */
  degradations: number;
  chargeInterets: number;
  soldePrimaire: number;
  soldePublic: number;
  dette: number;
  /** Trajectoire annoncée par le Gouvernement (ancre des marchés et de Bruxelles). */
  soldeObjectif: number;
  detteObjectif: number;
  ecartIG: number;
  soldePrimaireStabilisant: number;
  /** Effet ex ante des mesures sur le solde. */
  effetBrut: number;
  /** Effet effectif sur le solde, après effets de second tour (vs référence). */
  effetNet: number;
}
