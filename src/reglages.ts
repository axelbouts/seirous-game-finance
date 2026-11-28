import type { LevierId, Mesure } from "./types";

/**
 * Réglages en unités de politique publique (taux, indexation, rythme de dépense) convertis en Md€.
 *
 * - « niveau » : le réglage s'applique chaque année au même niveau (ex. taux de TVA) ;
 *   montant = (valeur − référence) × rendement × sens.
 * - « rythme » : le réglage porte sur une évolution annuelle (ex. progression de l'ONDAM) ;
 *   l'écart se cumule : montant de l'année k (k = 1 à 5) = (valeur − référence) × rendement × sens × k.
 *
 * Rendements : ordres de grandeur statiques, à valider par le comité scientifique (ils ne
 * tiennent pas encore compte des comportements, sauf mention).
 */
export type ModeReglage = "niveau" | "rythme";

export interface Reglage {
  levier: LevierId;
  libelle: string;
  unite: string;
  min: number;
  max: number;
  pas: number;
  /** Valeur de la trajectoire à politique inchangée. */
  reference: number;
  /** Md€ par unité d'écart à la référence (et par année de cumul en mode rythme). */
  rendement: number;
  /** +1 si augmenter la valeur améliore le solde (hausse d'impôt), −1 sinon (hausse de dépense). */
  sens: 1 | -1;
  mode: ModeReglage;
  /** Base de calcul du rendement, affichable au joueur. */
  base: string;
}

export const REGLAGES: readonly Reglage[] = [
  { levier: "impot_revenu", libelle: "Taux du barème de l'impôt sur le revenu", unite: "pt", min: -3, max: 3, pas: 0.5, reference: 0, rendement: 5, sens: 1, mode: "niveau", base: "≈ 5 Md€ par point ajouté à chaque tranche (IR 2027 : 102,5 Md€)" },
  { levier: "tva", libelle: "Taux normal de TVA", unite: "%", min: 17, max: 25, pas: 0.5, reference: 20, rendement: 7, sens: 1, mode: "niveau", base: "≈ 7 Md€ par point de taux normal" },
  { levier: "impot_societes", libelle: "Taux normal de l'impôt sur les sociétés", unite: "%", min: 15, max: 33, pas: 1, reference: 25, rendement: 2, sens: 1, mode: "niveau", base: "≈ 2 Md€ par point, après effets de base (IS 2027 : 58,5 Md€)" },
  { levier: "csg_cotisations", libelle: "Taux de CSG sur les revenus d'activité", unite: "%", min: 7.2, max: 11.2, pas: 0.1, reference: 9.2, rendement: 14, sens: 1, mode: "niveau", base: "≈ 14 Md€ par point de CSG" },
  { levier: "patrimoine", libelle: "Droits de succession et de donation", unite: "% du produit", min: -50, max: 100, pas: 5, reference: 0, rendement: 0.2, sens: 1, mode: "niveau", base: "produit actuel ≈ 20 Md€" },
  { levier: "niches", libelle: "Rabot sur les principales niches fiscales", unite: "%", min: -10, max: 40, pas: 5, reference: 0, rendement: 0.6, sens: 1, mode: "niveau", base: "les 30 plus coûteuses ≈ 60 Md€" },
  { levier: "fiscalite_ecologique", libelle: "Taxe carbone", unite: "€/tCO₂", min: 0, max: 150, pas: 5, reference: 45, rendement: 0.25, sens: 1, mode: "niveau", base: "≈ 0,25 Md€ par €/t, gelée à 44,6 €/t depuis 2018" },
  { levier: "retraites", libelle: "Sous-indexation des pensions sur l'inflation", unite: "pt/an", min: -1, max: 2, pas: 0.25, reference: 0, rendement: 3.6, sens: 1, mode: "rythme", base: "≈ 3,6 Md€ par point et par an (pensions ≈ 363 Md€)" },
  { levier: "sante_ondam", libelle: "Progression de l'ONDAM", unite: "%/an", min: 1, max: 4.5, pas: 0.1, reference: 2.9, rendement: 2.8, sens: -1, mode: "rythme", base: "≈ 2,8 Md€ par point et par an (ONDAM 2027 : 279 Md€) ; référence = croissance du PIB en valeur" },
  { levier: "masse_salariale", libelle: "Évolution des effectifs publics", unite: "%/an", min: -2, max: 1, pas: 0.25, reference: 0, rendement: 3.8, sens: -1, mode: "rythme", base: "≈ 3,8 Md€ et 57 000 postes par point et par an" },
  { levier: "collectivites", libelle: "Progression des dépenses locales", unite: "%/an", min: 1, max: 4, pas: 0.1, reference: 2.9, rendement: 3.3, sens: -1, mode: "rythme", base: "≈ 3,3 Md€ par point et par an (dépenses locales ≈ 330 Md€)" },
  { levier: "regalien", libelle: "Budgets régaliens et éducation, en volume", unite: "%/an", min: -2, max: 4, pas: 0.25, reference: 0, rendement: 2.2, sens: -1, mode: "rythme", base: "≈ 2,2 Md€ par point et par an (défense, sécurité, justice, éducation, recherche ≈ 220 Md€)" },
  { levier: "aides_transferts", libelle: "Sous-indexation des prestations hors retraites", unite: "pt/an", min: -1, max: 3, pas: 0.25, reference: 0, rendement: 1.3, sens: 1, mode: "rythme", base: "≈ 1,3 Md€ par point et par an (famille, logement, minima, chômage)" },
];

const INDEX = new Map(REGLAGES.map((r) => [r.levier, r]));

export function reglage(id: LevierId): Reglage {
  const r = INDEX.get(id);
  if (!r) throw new Error(`Pas de réglage pour ${id}`);
  return r;
}

export type Montee = "progressive" | "immediate";

/**
 * Convertit les réglages du joueur en mesures (Md€ par année).
 * `progressive` : les réglages de niveau montent en charge par fractions égales jusqu'à la dernière année.
 * Les réglages de rythme se cumulent d'eux-mêmes.
 */
export function mesuresDepuisReglages(valeurs: Partial<Record<LevierId, number>>, annees: number[], montee: Montee = "progressive"): Mesure[] {
  const n = annees.length;
  const mesures: Mesure[] = [];
  for (const r of REGLAGES) {
    const valeur = valeurs[r.levier];
    if (valeur === undefined || valeur === r.reference) continue;
    const ecart = (valeur - r.reference) * r.rendement * r.sens;
    const montants = Object.fromEntries(
      annees.map((a, k) => {
        const facteur = r.mode === "rythme" ? k + 1 : montee === "immediate" ? 1 : (k + 1) / n;
        return [a, Math.round(ecart * facteur * 100) / 100];
      }),
    );
    mesures.push({ levier: r.levier, montants });
  }
  return mesures;
}
