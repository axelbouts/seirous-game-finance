import { generateur } from "./aleas";
import { reglage, reglagesDeReference, type Reglages } from "./reglages";

/**
 * Conseil des partis : les propositions budgétaires publiques des principaux groupes de
 * l'Assemblée nationale, traduites en réglages du jeu.
 *
 * Règles éditoriales (neutralité, spécification section 10) :
 * - les partis ne « parlent » pas : propositions à la troisième personne, avec leur source ;
 * - même format pour tous, 3 à 4 mesures chacun, ordre tiré au hasard à chaque partie ;
 * - toute traduction approximative est signalée (`approximation`) ;
 * - ce qui n'a pas d'équivalent dans le jeu est listé (`nonRepresentables`) plutôt que tu.
 *
 * Contenu établi à partir de documents publics de 2024-2025, résumé non officiel :
 * À VÉRIFIER avant toute diffusion, et à mettre à jour avec les programmes pour 2027.
 */
export interface PropositionPartie {
  texte: string;
  /** Réglage du jeu qui la traduit, et sa valeur. */
  reglage: string;
  valeur: number;
  approximation?: string;
  /** Mesure d'un an : le réglage revient à sa référence l'année suivante. */
  unAn?: true;
}

export interface Parti {
  id: string;
  nom: string;
  /** Documents publics d'où viennent les propositions. */
  source: string;
  propositions: PropositionPartie[];
  /** Ce que le parti défend de ne pas changer. */
  maintient: string[];
  nonRepresentables: string[];
}

export const AVERTISSEMENT_PARTIS =
  "Résumé non officiel des propositions publiques des partis (documents 2024-2025), traduit en réglages du jeu par approximation. Les programmes pour 2027 peuvent différer. À vérifier.";

export const PARTIS: readonly Parti[] = [
  {
    id: "lfi",
    nom: "La France insoumise",
    source: "Programme du Nouveau Front populaire (juin 2024) et L'Avenir en commun",
    propositions: [
      { texte: "Ramener l'âge légal de départ à 60 ans", reglage: "age_legal", valeur: 62, approximation: "le jeu ne descend pas sous 62 ans (âge actuel : 62 ans et 9 mois, réforme de 2023 suspendue)" },
      { texte: "Rétablir un impôt sur la fortune renforcé", reglage: "taxe_tres_hauts_patrimoines", valeur: 2, approximation: "modélisé par l'impôt plancher de 2 %, à l'assiette plus étroite qu'un ISF" },
      { texte: "Supprimer la flat tax et imposer les revenus du capital au barème", reglage: "ir_pfu", valeur: 25, approximation: "modélisé par un taux forfaitaire de 25 %" },
      { texte: "Revaloriser le point d'indice des fonctionnaires d'environ 10 %", reglage: "point_indice", valeur: 2, approximation: "+2 points par an au-dessus de la tendance" },
    ],
    maintient: [],
    nonRepresentables: ["SMIC à 1 600 € net", "Blocage des prix des produits de première nécessité"],
  },
  {
    id: "ps",
    nom: "Parti socialiste",
    source: "Positions du groupe socialiste lors des débats budgétaires de 2025",
    propositions: [
      { texte: "Impôt plancher de 2 % sur les patrimoines de plus de 100 M€ (taxe Zucman)", reglage: "taxe_tres_hauts_patrimoines", valeur: 2 },
      { texte: "Revaloriser toutes les pensions sur l'inflation en 2027", reglage: "retraites", valeur: -1.5, unAn: true, approximation: "annule le gel des pensions au-dessus de 1 260 € prévu par le PLFSS 2027, dont le coût est chiffré à ≈ 4 Md€" },
      { texte: "Maintenir la contribution exceptionnelle des grandes entreprises à ses taux de 2025", reglage: "is_surtaxe", valeur: 6.25, approximation: "revenir aux taux de 2025 (20,6 % et 41,2 %) au lieu de 15,7 % et 31,4 % ajoute ≈ 31 % aux 5 Md€ attendus" },
    ],
    maintient: ["Suspension de la réforme des retraites de 2023, obtenue en LFSS 2026"],
    nonRepresentables: ["Taxation des rachats d'actions"],
  },
  {
    id: "ecologistes",
    nom: "Les Écologistes",
    source: "Programme du Nouveau Front populaire (juin 2024) ; proposition de loi « Zucman » adoptée à l'Assemblée en février 2025",
    propositions: [
      { texte: "Impôt plancher de 2 % sur les patrimoines de plus de 100 M€ (taxe Zucman)", reglage: "taxe_tres_hauts_patrimoines", valeur: 2 },
      { texte: "Supprimer les niches fiscales favorables aux énergies fossiles", reglage: "niches_fossiles", valeur: 100, approximation: "limité aux tarifs réduits de gazole professionnel recensés dans les dépenses fiscales" },
      { texte: "Revenir à la retraite à 62 ans", reglage: "age_legal", valeur: 62 },
    ],
    maintient: [],
    nonRepresentables: ["Taxe sur le kérosène", "Impôt sur la fortune climatique"],
  },
  {
    id: "renaissance",
    nom: "Renaissance",
    source: "Positions du groupe Ensemble pour la République et annonces gouvernementales (2024-2025)",
    propositions: [
      { texte: "Réduire la durée maximale d'indemnisation chômage de 18 à 15 mois", reglage: "duree_chomage", valeur: 15 },
      { texte: "Réduire les effectifs de l'État", reglage: "masse_salariale", valeur: -0.25, approximation: "−0,25 % d'effectifs publics par an" },
      { texte: "Ralentir la progression des dépenses d'assurance maladie", reglage: "sante_ondam", valeur: 2.5, approximation: "ONDAM à 2,5 % par an" },
    ],
    maintient: ["Pas de hausse générale des impôts"],
    nonRepresentables: ["Lutte renforcée contre la fraude sociale et fiscale"],
  },
  {
    id: "modem",
    nom: "Les Démocrates (MoDem)",
    source: "Plan budgétaire présenté par François Bayrou le 15 juillet 2025",
    propositions: [
      { texte: "Année blanche : pas de revalorisation des prestations sociales", reglage: "aides_transferts", valeur: 1.75, unAn: true, approximation: "sous-indexation d'environ l'inflation, pendant un an" },
      { texte: "Doubler les franchises médicales", reglage: "franchises_medicales", valeur: 2 },
      { texte: "Année blanche : pas de revalorisation du barème de l'impôt sur le revenu", reglage: "ir_indexation_bareme", valeur: 2, unAn: true, approximation: "sous-indexation d'environ l'inflation, pendant un an" },
    ],
    maintient: ["Gel des pensions, déjà largement repris par le PLFSS 2027 pour les pensions au-dessus de 1 260 €"],
    nonRepresentables: ["Suppression de deux jours fériés"],
  },
  {
    id: "lr",
    nom: "Les Républicains",
    source: "Propositions des Républicains pour les budgets 2025 et 2026",
    propositions: [
      { texte: "Créer une allocation sociale unique plafonnée", reglage: "aides_transferts", valeur: 1, approximation: "modélisé par une sous-indexation d'un point par an des prestations" },
      { texte: "Réduire le nombre de fonctionnaires", reglage: "masse_salariale", valeur: -0.5, approximation: "−0,5 % d'effectifs publics par an" },
      { texte: "Augmenter l'effort de défense", reglage: "defense", valeur: 2, approximation: "+2 % par an en volume" },
    ],
    maintient: ["Pas de hausse d'impôts"],
    nonRepresentables: ["Restriction de l'aide médicale d'État"],
  },
  {
    id: "rn",
    nom: "Rassemblement national",
    source: "Programme du Rassemblement national pour les législatives de 2024",
    propositions: [
      { texte: "Baisser la TVA sur l'énergie à 5,5 %", reglage: "fiscalite_ecologique", valeur: 0, approximation: "modélisé par la suppression de la taxe carbone, d'un coût comparable (≈ 11 Md€)" },
      { texte: "Retraite à 62 ans, 60 ans pour les carrières longues", reglage: "age_legal", valeur: 62 },
      { texte: "Taxer les superprofits des grandes entreprises", reglage: "is_surtaxe", valeur: 10, approximation: "surtaxe de 10 % de l'IS, en plus de la contribution exceptionnelle du PLF 2027" },
    ],
    maintient: [],
    nonRepresentables: ["Baisse de la contribution française au budget européen", "Réduction des dépenses liées à l'immigration"],
  },
];

/** Réglages à remettre à leur référence l'année suivante (mesures d'un an). */
export function retoursApresUnAn(id: string): Reglages {
  const parti = PARTIS.find((p) => p.id === id);
  if (!parti) throw new Error(`Parti inconnu : ${id}`);
  return Object.fromEntries(parti.propositions.filter((p) => p.unAn).map((p) => [p.reglage, reglage(p.reglage).reference]));
}

/** Les réglages d'un budget qui suit la politique d'un parti (le reste à la référence). */
export function politiqueDuParti(id: string): Reglages {
  const parti = PARTIS.find((p) => p.id === id);
  if (!parti) throw new Error(`Parti inconnu : ${id}`);
  const r = reglagesDeReference();
  for (const p of parti.propositions) r[p.reglage] = p.valeur;
  return r;
}

/** Ordre de présentation tiré au hasard, mais stable pour une même partie (graine). */
export function ordreDesPartis(graine: number): Parti[] {
  const hasard = generateur(graine ^ 0x5eed);
  const ordre = [...PARTIS];
  for (let i = ordre.length - 1; i > 0; i--) {
    const j = Math.floor(hasard() * (i + 1));
    [ordre[i], ordre[j]] = [ordre[j]!, ordre[i]!];
  }
  return ordre;
}

/** Vérifie que chaque proposition vise un réglage existant, dans sa plage et sur son pas. */
export function verifierPartis(): string[] {
  const erreurs: string[] = [];
  for (const parti of PARTIS) {
    for (const p of parti.propositions) {
      try {
        const r = reglage(p.reglage);
        if (p.valeur < r.min || p.valeur > r.max) erreurs.push(`${parti.id} : ${p.reglage} hors plage`);
        const k = (p.valeur - r.min) / r.pas;
        if (Math.abs(k - Math.round(k)) > 1e-9) erreurs.push(`${parti.id} : ${p.reglage} hors pas`);
        if (p.valeur === r.reference) erreurs.push(`${parti.id} : ${p.reglage} ne change rien`);
      } catch {
        erreurs.push(`${parti.id} : réglage inconnu ${p.reglage}`);
      }
    }
  }
  return erreurs;
}
