import { levier } from "./leviers";
import type { LevierId, Mesure } from "./types";

/**
 * Réglages en unités de politique publique, en deux niveaux de zoom (spécification, section 4) :
 * - niveau 1 : un réglage principal par levier (son `id` est celui du levier) ;
 * - niveau 2 : des sous-leviers rattachés au même levier, dont les effets s'additionnent.
 *
 * Modes :
 * - « niveau » : le réglage s'applique l'année où il est choisi (un taux) ;
 *   montant = (valeur − référence) × rendement × sens, atteint en `delai` années ;
 * - « rythme » : le réglage porte sur une évolution annuelle ; les écarts se cumulent.
 *
 * Rendements : ordres de grandeur statiques. `statut` dit d'où vient le chiffre ; tout ce qui est
 * « estimation à sourcer » doit être remplacé par un chiffrage public (Voies et moyens, Trésor,
 * IPP, OpenFisca) avant diffusion.
 */
export type ModeReglage = "niveau" | "rythme";

export interface Reglage {
  /** Identifiant du sous-levier ; égal à `levier` pour le réglage principal. */
  id: string;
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
  /** Rendement quand la valeur dépasse la référence, s'il diffère (effet non linéaire). */
  rendementHausse?: number;
  /** +1 si augmenter la valeur améliore le solde (hausse d'impôt), −1 sinon. */
  sens: 1 | -1;
  mode: ModeReglage;
  /** Années pour atteindre le plein effet (mode niveau), 1 par défaut. */
  delai?: number;
  /** Base de calcul du rendement, affichable au joueur. */
  base: string;
  /**
   * Zone documentée : plage où le rendement s'appuie sur des chiffrages publiés. Au-delà, pour une
   * recette, chaque unité supplémentaire ne rapporte qu'une fraction (`ATTENUATION_HORS_ZONE`) du
   * rendement, pour tenir compte des comportements (évasion, exil, moindre consommation).
   */
  zone: [number, number];
  statut: "source officielle" | "ordre de grandeur v0" | "estimation à sourcer" | "très incertain";
}

type SansZone = Omit<Reglage, "zone">;
type R = Omit<Reglage, "statut" | "zone"> & { statut?: Reglage["statut"] };
const v0 = (r: R): SansZone => ({ statut: "ordre de grandeur v0", ...r });
const n2 = (r: R): SansZone => ({ statut: "estimation à sourcer", ...r });
const off = (r: R): SansZone => ({ statut: "source officielle", ...r });

const CATALOGUE: SansZone[] = [
  // ——— Impôt sur le revenu
  v0({ id: "impot_revenu", levier: "impot_revenu", libelle: "Taux du barème de l'impôt sur le revenu", unite: "pt", min: -3, max: 3, pas: 0.5, reference: 0, rendement: 5, sens: 1, mode: "niveau", base: "≈ 5 Md€ par point ajouté à chaque tranche (IR 2027 : 102,5 Md€)" }),
  n2({ id: "ir_tranche_haute", levier: "impot_revenu", libelle: "Taux de la tranche la plus haute", unite: "%", min: 41, max: 60, pas: 1, reference: 45, rendement: 0.25, sens: 1, mode: "niveau", base: "≈ 0,25 Md€ par point, après réaction des hauts revenus" }),
  off({ id: "ir_indexation_bareme", levier: "impot_revenu", libelle: "Sous-indexation du barème de l'IR sur l'inflation", unite: "pt/an", min: 0, max: 3, pas: 0.5, reference: 0, rendement: 1.9, sens: 1, mode: "rythme", base: "ne pas indexer le barème (inflation 2,1 %) rapporterait près de 4 Md€ (PLF 2027, exposé des motifs de l'article 2)" }),
  off({ id: "ir_abattement_retraites", levier: "impot_revenu", libelle: "Plafond de l'abattement de 10 % sur les pensions, par foyer", unite: "€", min: 0, max: 4500, pas: 50, reference: 3000, rendement: 0.00157, rendementHausse: 0.00097, sens: -1, mode: "niveau", base: "plafond ramené de 4 439 € à 3 000 € (PLF 2027, art. 3 : +1,4 Md€ en 2027, 4,6 millions de foyers) ; coût restant 4 715 M€ en 2027 (Voies et moyens, tome II, n° 120401)" }),
  n2({ id: "ir_quotient_familial", levier: "impot_revenu", libelle: "Plafond du quotient familial par demi-part", unite: "€", min: 1000, max: 2500, pas: 5, reference: 1845, rendement: 0.002, sens: -1, mode: "niveau", base: "plafond 2027 : 1 845 € (PLF 2027, article 2) ; ≈ 0,2 Md€ par tranche de 100 €" }),
  n2({ id: "ir_pfu", levier: "impot_revenu", libelle: "Taux d'impôt du prélèvement forfaitaire unique (flat tax)", unite: "%", min: 10, max: 25, pas: 0.5, reference: 12.8, rendement: 0.4, sens: 1, mode: "niveau", base: "≈ 0,4 Md€ par point, revenus du capital, après comportements" }),
  // ——— TVA
  v0({ id: "tva", levier: "tva", libelle: "Taux normal de TVA", unite: "%", min: 17, max: 25, pas: 0.5, reference: 20, rendement: 7, sens: 1, mode: "niveau", base: "≈ 7 Md€ par point de taux normal" }),
  off({ id: "tva_intermediaire", levier: "tva", libelle: "Taux intermédiaire de TVA (restauration, travaux, hébergement)", unite: "%", min: 7, max: 20, pas: 0.5, reference: 10, rendement: 1.5, sens: 1, mode: "niveau", base: "les dépenses fiscales au taux de 10 % coûtent 14,8 Md€ par rapport au taux normal, soit ≈ 1,5 Md€ par point (Voies et moyens, tome II, annexe 3, toutes APU)" }),
  n2({ id: "tva_reduit", levier: "tva", libelle: "Taux réduit de TVA (alimentation, énergie)", unite: "%", min: 5, max: 10, pas: 0.5, reference: 5.5, rendement: 2.3, sens: 1, mode: "niveau", base: "≈ 2,3 Md€ par point" }),
  // ——— Impôt sur les sociétés
  v0({ id: "impot_societes", levier: "impot_societes", libelle: "Taux normal de l'impôt sur les sociétés", unite: "%", min: 15, max: 33, pas: 1, reference: 25, rendement: 2, sens: 1, mode: "niveau", base: "≈ 2 Md€ par point, après effets de base (IS 2027 : 58,5 Md€)" }),
  off({ id: "is_surtaxe", levier: "impot_societes", libelle: "Surtaxe d'IS supplémentaire des grandes entreprises", unite: "% de l'IS", min: 0, max: 40, pas: 1.25, reference: 0, rendement: 0.25, sens: 1, mode: "niveau", base: "en plus de la contribution exceptionnelle reconduite pour 2027 à 15,7 % et 31,4 % de l'IS, qui rapporte 5 Md€ (PLF 2027, art. 15 et évaluation préalable)" }),
  off({ id: "is_cir", levier: "impot_societes", libelle: "Taux du crédit d'impôt recherche", unite: "%", min: 0, max: 30, pas: 1, reference: 30, rendement: 0.246, sens: -1, mode: "niveau", base: "coût du CIR : 7 382 M€ en 2027 (Voies et moyens, tome II, n° 200302)" }),
  // ——— CSG et cotisations
  off({ id: "csg_cotisations", levier: "csg_cotisations", libelle: "Taux de CSG sur les revenus d'activité", unite: "%", min: 7.2, max: 11.2, pas: 0.1, reference: 9.2, rendement: 10, sens: 1, mode: "niveau", base: "CSG sur les revenus d'activité : 88,2 Md€ en 2027, hors part affectée à la Cades (PLFSS 2027, annexe 3, tableau 10), soit ≈ 10 Md€ par point" }),
  off({ id: "csg_capital", levier: "csg_cotisations", libelle: "Taux de CSG sur les revenus du capital", unite: "%", min: 9.2, max: 13.6, pas: 0.1, reference: 10.6, rendement: 1.7, sens: 1, mode: "niveau", base: "CSG sur les revenus du capital : 18,0 Md€ en 2027 (PLFSS 2027, annexe 3, tableau 10), soit ≈ 1,7 Md€ par point" }),
  n2({ id: "csg_retraites", levier: "csg_cotisations", libelle: "Taux plein de CSG des retraités", unite: "%", min: 6.6, max: 9.2, pas: 0.1, reference: 8.3, rendement: 2.3, sens: 1, mode: "niveau", base: "CSG sur les revenus de remplacement : 28,6 Md€ en 2027 (PLFSS 2027, annexe 3) ; part au taux plein à sourcer" }),
  off({ id: "allegements_cotisations", levier: "csg_cotisations", libelle: "Rabot sur les allègements généraux de cotisations patronales", unite: "%", min: -10, max: 40, pas: 5, reference: 0, rendement: 0.52, sens: 1, mode: "niveau", base: "allègements généraux : 51 971 M€ en 2027 après mesures, régimes de base (PLFSS 2027, annexe 4, tableau 24) ; effet sur l'emploi non modélisé" }),
  // ——— Patrimoine
  v0({ id: "patrimoine", levier: "patrimoine", libelle: "Droits de succession et de donation", unite: "% du produit", min: -50, max: 100, pas: 5, reference: 0, rendement: 0.2, sens: 1, mode: "niveau", base: "produit actuel ≈ 20 Md€" }),
  n2({ id: "taxe_tres_hauts_patrimoines", levier: "patrimoine", libelle: "Impôt plancher sur les patrimoines de plus de 100 M€", unite: "%", min: 0, max: 2, pas: 0.25, reference: 0, rendement: 3, sens: 1, mode: "niveau", base: "≈ 3 Md€ par point : chiffrages publics de 5 à 20 Md€ à 2 % selon l'exil supposé", statut: "très incertain" }),
  n2({ id: "taxe_fonciere", levier: "patrimoine", libelle: "Taxe foncière : revalorisation des valeurs locatives", unite: "%", min: -10, max: 20, pas: 1, reference: 0, rendement: 0.45, sens: 1, mode: "niveau", base: "taxe foncière ≈ 45 Md€, perçue par les collectivités" }),
  // ——— Niches
  v0({ id: "niches", levier: "niches", libelle: "Rabot sur les principales niches fiscales", unite: "%", min: -10, max: 40, pas: 5, reference: 0, rendement: 0.6, sens: 1, mode: "niveau", base: "les 30 plus coûteuses ≈ 60 Md€" }),
  off({ id: "niche_emploi_domicile", levier: "niches", libelle: "Réduction du crédit d'impôt pour l'emploi à domicile", unite: "%", min: 0, max: 50, pas: 5, reference: 0, rendement: 0.0712, sens: 1, mode: "niveau", base: "coût : 7 117 M€ en 2027 (Voies et moyens, tome II, n° 110246)" }),
  off({ id: "niche_heures_sup", levier: "niches", libelle: "Suppression des exonérations fiscales et sociales des heures supplémentaires", unite: "%", min: 0, max: 100, pas: 10, reference: 0, rendement: 0.0569, sens: 1, mode: "niveau", base: "impôt sur le revenu 2 273 M€ (Voies et moyens, tome II, n° 120146) + cotisations 3 415 M€ (PLFSS 2027, annexe 4, tableau 24) en 2027" }),
  // ——— Fiscalité écologique
  v0({ id: "fiscalite_ecologique", levier: "fiscalite_ecologique", libelle: "Taxe carbone", unite: "€/tCO₂", min: 0, max: 150, pas: 5, reference: 45, rendement: 0.25, sens: 1, mode: "niveau", base: "≈ 0,25 Md€ par €/t, gelée à 44,6 €/t depuis 2018" }),
  off({ id: "niches_fossiles", levier: "fiscalite_ecologique", libelle: "Suppression des tarifs réduits d'accise sur le gazole professionnel", unite: "%", min: 0, max: 100, pas: 10, reference: 0, rendement: 0.0361, sens: 1, mode: "niveau", base: "transport routier de marchandises 1 306 M€, gazole non routier 398 M€, transport public de voyageurs 185 M€, autres usages 1 719 M€ en 2027 (Voies et moyens, tome II, n° 800221, 800201, 800222, 800229)" }),
  // ——— Retraites
  off({ id: "retraites", levier: "retraites", libelle: "Sous-indexation des pensions de base sur l'inflation", unite: "pt/an", min: -2, max: 2, pas: 0.25, reference: 0, rendement: 2.8, sens: 1, mode: "rythme", base: "ne revaloriser aucune pension en 2027 (inflation 1,7 %) économiserait 4,7 Md€ net des effets retour de CSG (PLFSS 2027, annexe 9, article 35), soit ≈ 2,8 Md€ par point ; la référence intègre déjà le gel des pensions au-dessus de 1 260 € par mois prévu pour 2027 (4,0 Md€)" }),
  n2({ id: "age_legal", levier: "retraites", libelle: "Âge légal de départ", unite: "ans", min: 62, max: 66, pas: 0.25, reference: 62.75, rendement: 9, sens: 1, mode: "niveau", delai: 4, base: "réforme de 2023 suspendue au 1er septembre 2026 : âge figé à 62 ans et 9 mois (PLFSS 2027, annexe 3) ; ≈ 9 Md€ par année d'âge à plein effet, atteint en 4 ans, à sourcer" }),
  off({ id: "retraites_aisees", levier: "retraites", libelle: "Sous-indexation des pensions au-dessus de 2 000 € par mois", unite: "pt/an", min: 0, max: 3, pas: 0.25, reference: 0, rendement: 1.5, sens: 1, mode: "rythme", base: "7,0 millions de retraités ; leur gel en 2027 rapporterait ≈ 2,6 Md€ (PLFSS 2027, annexe 9, article 35 : 4,7 − 0,7 − 1,4), soit ≈ 1,5 Md€ par point" }),
  // ——— Santé
  v0({ id: "sante_ondam", levier: "sante_ondam", libelle: "Progression de l'ONDAM", unite: "%/an", min: 1, max: 4.5, pas: 0.1, reference: 2.9, rendement: 2.8, sens: -1, mode: "rythme", base: "≈ 2,8 Md€ par point et par an : ONDAM 2027 de 278,7 Md€, +2,0 % (PLFSS 2027, annexe 5) ; référence = croissance du PIB en valeur" }),
  off({ id: "franchises_medicales", levier: "sante_ondam", libelle: "Franchise médicale par boîte de médicaments", unite: "€", min: 0, max: 3, pas: 0.5, reference: 1, rendement: 2.3, sens: 1, mode: "niveau", base: "doubler franchises et participations forfaitaires ainsi que leurs plafonds rapporterait 2,3 Md€ (mesure écartée de la LFSS 2026, PLFSS 2027, annexe 5) ; plafonds portés à 70 € par an en 2026" }),
  n2({ id: "prix_medicaments", levier: "sante_ondam", libelle: "Baisse annuelle des prix des médicaments remboursés", unite: "%/an", min: 0, max: 5, pas: 0.5, reference: 0, rendement: 0.25, sens: 1, mode: "rythme", base: "médicaments remboursés ≈ 25 Md€" }),
  n2({ id: "jours_carence", levier: "sante_ondam", libelle: "Jours de carence des arrêts maladie", unite: "jours", min: 0, max: 7, pas: 1, reference: 3, rendement: 0.25, sens: 1, mode: "niveau", base: "≈ 0,25 Md€ par jour de carence" }),
  // ——— Masse salariale
  v0({ id: "masse_salariale", levier: "masse_salariale", libelle: "Évolution des effectifs publics", unite: "%/an", min: -2, max: 1, pas: 0.25, reference: 0, rendement: 3.8, sens: -1, mode: "rythme", base: "≈ 3,8 Md€ et 57 000 postes par point et par an" }),
  n2({ id: "point_indice", levier: "masse_salariale", libelle: "Point d'indice : écart à la revalorisation tendancielle", unite: "pt/an", min: -2, max: 2, pas: 0.25, reference: 0, rendement: 2.2, sens: -1, mode: "rythme", base: "≈ 2,2 Md€ par point, trois fonctions publiques" }),
  // ——— Collectivités
  v0({ id: "collectivites", levier: "collectivites", libelle: "Progression des dépenses locales", unite: "%/an", min: 1, max: 4, pas: 0.1, reference: 2.9, rendement: 3.3, sens: -1, mode: "rythme", base: "≈ 3,3 Md€ par point et par an (dépenses locales ≈ 330 Md€)" }),
  n2({ id: "dotations_collectivites", levier: "collectivites", libelle: "Dotations de l'État aux collectivités : écart à la tendance", unite: "%/an", min: -3, max: 2, pas: 0.25, reference: 0, rendement: 0.27, sens: -1, mode: "rythme", base: "concours ≈ 54 Md€ ; la moitié seulement améliore le solde public, le reste est reporté sur le déficit local" }),
  // ——— Régalien
  v0({ id: "regalien", levier: "regalien", libelle: "Budgets régaliens et éducation, en volume", unite: "%/an", min: -2, max: 4, pas: 0.25, reference: 0, rendement: 2.2, sens: -1, mode: "rythme", base: "≈ 2,2 Md€ par point et par an (défense, sécurité, justice, éducation, recherche ≈ 220 Md€)" }),
  n2({ id: "defense", levier: "regalien", libelle: "Budget de la défense : effort supplémentaire en volume", unite: "%/an", min: -2, max: 6, pas: 0.5, reference: 0, rendement: 0.63, sens: -1, mode: "rythme", base: "défense ≈ 63 Md€ en 2027" }),
  n2({ id: "education", levier: "regalien", libelle: "Éducation nationale : évolution en volume", unite: "%/an", min: -2, max: 3, pas: 0.25, reference: 0, rendement: 0.9, sens: -1, mode: "rythme", base: "≈ 90 Md€" }),
  // ——— Aides et transferts
  v0({ id: "aides_transferts", levier: "aides_transferts", libelle: "Sous-indexation des prestations hors retraites", unite: "pt/an", min: -1, max: 3, pas: 0.25, reference: 0, rendement: 1.3, sens: 1, mode: "rythme", base: "≈ 1,3 Md€ par point et par an (famille, logement, minima, chômage), à sourcer ; la référence intègre déjà le gel du barème des prestations familiales en 2027 (PLFSS 2027, annexe 3)" }),
  n2({ id: "aides_logement", levier: "aides_transferts", libelle: "Sous-indexation des aides au logement", unite: "pt/an", min: 0, max: 3, pas: 0.25, reference: 0, rendement: 0.16, sens: 1, mode: "rythme", base: "aides au logement ≈ 16 Md€" }),
  n2({ id: "duree_chomage", levier: "aides_transferts", libelle: "Durée maximale d'indemnisation chômage", unite: "mois", min: 12, max: 24, pas: 1, reference: 18, rendement: 0.75, sens: -1, mode: "niveau", delai: 2, base: "≈ 0,75 Md€ par mois de durée, plein effet en 2 ans" }),
  n2({ id: "minima_sociaux", levier: "aides_transferts", libelle: "Revalorisation exceptionnelle des minima sociaux", unite: "%", min: 0, max: 10, pas: 1, reference: 0, rendement: 0.3, sens: -1, mode: "niveau", base: "RSA, AAH, minimum vieillesse ≈ 30 Md€" }),
  n2({ id: "aides_entreprises", levier: "aides_transferts", libelle: "Réduction des aides budgétaires aux entreprises", unite: "%", min: 0, max: 30, pas: 5, reference: 0, rendement: 0.35, sens: 1, mode: "niveau", base: "aides budgétaires hors niches ≈ 35 Md€" }),
];

/**
 * Plages élargies pour laisser place aux propositions des partis et aux mesures disruptives.
 * L'ancienne plage du catalogue devient la zone documentée.
 */
const PLAGES_LIBRES: Record<string, [number, number]> = {
  impot_revenu: [-10, 10],
  ir_tranche_haute: [30, 90],
  ir_indexation_bareme: [-3, 5],
  ir_abattement_retraites: [0, 6000],
  ir_quotient_familial: [0, 4000],
  ir_pfu: [0, 45],
  tva: [10, 30],
  tva_intermediaire: [0, 25],
  tva_reduit: [0, 20],
  impot_societes: [0, 50],
  is_surtaxe: [0, 100],
  is_cir: [0, 60],
  csg_cotisations: [0, 20],
  csg_capital: [0, 25],
  csg_retraites: [0, 15],
  allegements_cotisations: [-50, 100],
  patrimoine: [-100, 300],
  taxe_tres_hauts_patrimoines: [0, 5],
  taxe_fonciere: [-50, 50],
  niches: [-50, 100],
  niche_emploi_domicile: [0, 100],
  niche_heures_sup: [-100, 100],
  fiscalite_ecologique: [0, 300],
  niches_fossiles: [0, 100],
  retraites: [-3, 5],
  age_legal: [60, 70],
  retraites_aisees: [0, 5],
  sante_ondam: [-2, 8],
  franchises_medicales: [0, 10],
  prix_medicaments: [0, 10],
  jours_carence: [0, 10],
  masse_salariale: [-5, 5],
  point_indice: [-5, 5],
  collectivites: [-2, 8],
  dotations_collectivites: [-10, 5],
  regalien: [-5, 10],
  defense: [-5, 15],
  education: [-5, 5],
  aides_transferts: [-3, 6],
  aides_logement: [-3, 10],
  duree_chomage: [6, 36],
  minima_sociaux: [-20, 50],
  aides_entreprises: [0, 100],
};

/** Fraction du rendement d'une recette au-delà de la zone documentée (hypothèse de prudence). */
export const ATTENUATION_HORS_ZONE = 0.5;

export const REGLAGES: readonly Reglage[] = CATALOGUE.map((r) => {
  const [min, max] = PLAGES_LIBRES[r.id] ?? [r.min, r.max];
  return { ...r, zone: [r.min, r.max] as [number, number], min: Math.min(min, r.min), max: Math.max(max, r.max) };
});

const INDEX = new Map(REGLAGES.map((r) => [r.id, r]));

/** La valeur sort-elle des chiffrages publiés ? */
export function horsZone(r: Reglage, valeur: number): boolean {
  return valeur < r.zone[0] || valeur > r.zone[1];
}

/**
 * Écart à la référence converti en Md€ (sans le sens) : linéaire dans la zone documentée ;
 * au-delà, atténué pour les recettes (les dépenses restent linéaires).
 */
export function montantEcart(r: Reglage, valeur: number): number {
  const attenuation = levier(r.levier).famille === "recettes" ? ATTENUATION_HORS_ZONE : 1;
  const ref = r.reference;
  if (valeur === ref) return 0;
  const haut = valeur > ref;
  const taux = haut && r.rendementHausse !== undefined ? r.rendementHausse : r.rendement;
  const borne = haut ? Math.max(ref, r.zone[1]) : Math.min(ref, r.zone[0]);
  const dansZone = haut ? Math.min(valeur, borne) - ref : Math.max(valeur, borne) - ref;
  const horsZoneEcart = valeur - ref - dansZone;
  return (dansZone + horsZoneEcart * attenuation) * taux;
}

export function reglage(id: string): Reglage {
  const r = INDEX.get(id);
  if (!r) throw new Error(`Réglage inconnu : ${id}`);
  return r;
}

/** Sous-leviers d'un levier, le réglage principal en premier. */
export function reglagesDuLevier(levier: LevierId): Reglage[] {
  return REGLAGES.filter((r) => r.levier === levier).sort((a, b) => Number(b.id === levier) - Number(a.id === levier));
}

/** Valeurs des réglages, par identifiant de sous-levier. */
export type Reglages = Partial<Record<string, number>>;

/** Réglages choisis par le joueur, par année. Une année absente reprend les réglages de la précédente. */
export type Historique = Partial<Record<number, Reglages>>;

export function reglagesDeReference(): Reglages {
  return Object.fromEntries(REGLAGES.map((r) => [r.id, r.reference]));
}

/** Complète l'historique : chaque année reprend les réglages de la précédente, puis les références. */
export function reglagesParAnnee(historique: Historique, annees: number[]): Record<number, Reglages> {
  const res: Record<number, Reglages> = {};
  let courant = reglagesDeReference();
  for (const a of annees) {
    courant = { ...courant, ...(historique[a] ?? {}) };
    res[a] = courant;
  }
  return res;
}

const arrondi = (x: number) => Math.round(x * 100) / 100;

/** Montants (Md€) de chaque sous-levier actif, par année. */
export function montantsParSousLevier(historique: Historique, annees: number[]): Map<string, Record<number, number>> {
  const parAnnee = reglagesParAnnee(historique, annees);
  const res = new Map<string, Record<number, number>>();
  for (const r of REGLAGES) {
    let cumul = 0;
    let effectif = 0;
    const montants: Record<number, number> = {};
    for (const a of annees) {
      const v = parAnnee[a]![r.id] ?? r.reference;
      const ecart = montantEcart(r, v) * r.sens;
      if (r.mode === "rythme") {
        cumul += ecart;
        montants[a] = arrondi(cumul);
      } else {
        // Montée en charge linéaire vers la cible en `delai` années.
        const pasMax = Math.max(Math.abs(ecart), Math.abs(effectif)) / (r.delai ?? 1);
        effectif += Math.max(-pasMax, Math.min(pasMax, ecart - effectif));
        montants[a] = arrondi(effectif);
      }
    }
    if (Object.values(montants).some((m) => m !== 0)) res.set(r.id, montants);
  }
  return res;
}

/** Convertit l'historique en mesures du moteur : les sous-leviers s'additionnent par levier. */
export function mesuresDepuisHistorique(historique: Historique, annees: number[]): Mesure[] {
  const parLevier = new Map<LevierId, Record<number, number>>();
  for (const [id, montants] of montantsParSousLevier(historique, annees)) {
    const levier = reglage(id).levier;
    const total = parLevier.get(levier) ?? {};
    for (const a of annees) total[a] = arrondi((total[a] ?? 0) + (montants[a] ?? 0));
    parLevier.set(levier, total);
  }
  return [...parLevier.entries()]
    .filter(([, m]) => Object.values(m).some((x) => x !== 0))
    .map(([levier, montants]) => ({ levier, montants }));
}

export type Montee = "progressive" | "immediate";

/**
 * Réglages fixés pour tout le mandat. `progressive` : les réglages de niveau montent par fractions
 * égales jusqu'à la dernière année ; les réglages de rythme se cumulent d'eux-mêmes.
 */
export function mesuresDepuisReglages(valeurs: Reglages, annees: number[], montee: Montee = "progressive"): Mesure[] {
  const n = annees.length;
  const historique: Historique = {};
  annees.forEach((a, k) => {
    historique[a] = Object.fromEntries(
      Object.entries(valeurs).map(([id, v]) => {
        const r = reglage(id);
        const facteur = r.mode === "niveau" && montee === "progressive" ? (k + 1) / n : 1;
        return [id, r.reference + (v! - r.reference) * facteur];
      }),
    );
  });
  return mesuresDepuisHistorique(historique, annees);
}
