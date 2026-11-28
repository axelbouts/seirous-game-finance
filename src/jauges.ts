import { levier } from "./leviers";
import { simuler, type EntreeSimulation } from "./moteur";
import { PARAMETRES_DEFAUT } from "./parametres";
import type { LevierId, Mesure, ResultatAnnee } from "./types";
import { coutDeltas, voterBudgets, type Decision, type ParametresAcceptabilite, type VoteAnnee } from "./vote";

/**
 * Les 4 jauges en tension (spécification, section 6).
 * Tous les seuils sont des hypothèses publiées et réglables en mode expert.
 */
export interface ParametresJauges {
  /** Game over si l'écart OAT-Bund dépasse ce seuil (fraction). */
  seuilSpread: number;
  /** Game over à ce nombre de dégradations de note. */
  degradationsMax: number;
  /**
   * Procédure de déficit excessif : tant que le déficit dépasse le seuil, le solde corrigé de la
   * conjoncture doit s'améliorer d'au moins `ajustementMinimal` par an. Les manques s'accumulent
   * dans un compte de contrôle ; au-delà de `seuilCompteControle` : avertissement, puis sanction
   * si le dépassement persiste `anneesAvantSanction` années.
   */
  ajustementMinimal: number;
  seuilCompteControle: number;
  anneesAvantSanction: number;
  /** Seuil de déficit excessif (traité). */
  seuilDeficit: number;
  /** Récession : nombre d'années consécutives de croissance réelle négative. */
  anneesRecession: number;
  /** Loi d'Okun : hausse du chômage par point de PIB perdu. */
  okun: number;
  chomageReference: number;
  acceptabilite: ParametresAcceptabilite;
}

export const PARAMETRES_JAUGES_DEFAUT: ParametresJauges = {
  seuilSpread: 0.02,
  degradationsMax: 2,
  ajustementMinimal: 0.005,
  seuilCompteControle: 0.006,
  anneesAvantSanction: 2,
  seuilDeficit: 0.03,
  anneesRecession: 2,
  okun: 0.5,
  chomageReference: 0.077,
  acceptabilite: { initial: 50, seuilCensure: 20, coutParMd: 0.6, gainRelachement: 0.5, retour: 0.35, seuilAdoption: 32, coutForce: 6 },
};

export type IdJauge = "soutenabilite" | "europe" | "economie" | "acceptabilite";

export interface JaugesAnnee {
  soutenabilite: { spread: number; degradations: number; rompue: boolean };
  europe: { compteControle: number; deficitExcessif: boolean; avertissement: boolean; rompue: boolean };
  economie: { croissanceReelle: number; chomage: number; anneesRecession: number; rompue: boolean };
  acceptabilite: { indice: number; rompue: boolean };
}

export interface AnneeJeu {
  resultat: ResultatAnnee;
  vote: VoteAnnee;
  jauges: JaugesAnnee;
}

export type Fin =
  | { type: "terme" }
  | { type: "rupture"; annee: number; jauge: IdJauge; motif: string };

export interface Profil {
  detteFinale: number;
  soldeFinal: number;
  croissanceCumulee: number;
  /** Effort ex ante de la dernière année jouée, en Md€, par famille. */
  effortRecettes: number;
  effortDepenses: number;
  partRecettes: number | null;
  /** Écarts à la trajectoire annoncée en fin de partie. */
  ecartDetteObjectif: number;
  ecartSoldeObjectif: number;
}

export interface EntreePartie extends EntreeSimulation {
  /** Décision du joueur au moment du vote, par année (« accepter » par défaut). */
  decisions?: Partial<Record<number, Decision>>;
}

export interface Partie {
  annees: AnneeJeu[];
  /** Mesures réellement adoptées après les votes. */
  mesuresAdoptees: Mesure[];
  fin: Fin;
  profil: Profil;
}

function montant(m: Mesure, annee: number): number {
  return m.montants[annee] ?? 0;
}

/** Coût politique des nouvelles mesures de l'année, sans vote (variation de niveau vs l'année précédente). */
export function coutPolitique(mesures: Mesure[], annee: number, p: ParametresAcceptabilite): number {
  const deltas: Partial<Record<LevierId, number>> = {};
  for (const m of mesures) deltas[m.levier] = (deltas[m.levier] ?? 0) + montant(m, annee) - montant(m, annee - 1);
  return coutDeltas(deltas, p);
}

/** Joue une partie complète : votes, simulation des mesures adoptées, jauges, arrêt à la première rupture, profil. */
export function jouerPartie(entree: EntreePartie, pj: ParametresJauges = PARAMETRES_JAUGES_DEFAUT): Partie {
  const anneesMillesime = entree.millesime.annees.map((a) => a.annee);
  const { mesuresEffectives, votes } = voterBudgets(entree.mesures ?? [], anneesMillesime, pj.acceptabilite, entree.decisions);
  const resultats = simuler({ ...entree, mesures: mesuresEffectives });
  const annees: AnneeJeu[] = [];
  let fin: Fin = { type: "terme" };
  const semiElasticite = (entree.parametres ?? PARAMETRES_DEFAUT).semiElasticiteSolde;
  let compteControle = 0;
  let anneesDepassement = 0;
  let soldeCorrigePrec = entree.millesime.initial.soldePublic;
  let deficitExcessifPrec = soldeCorrigePrec < -pj.seuilDeficit;
  let anneesRecession = 0;

  for (const [k, r] of resultats.entries()) {
    const vote = votes[k]!;
    // Le solde corrigé neutralise l'effet récessif des mesures du joueur (proxy du solde structurel).
    const soldeCorrige = r.soldePublic - semiElasticite * r.ecartPib;
    // Clause dérogatoire : pas d'ajustement exigé une année de récession.
    if (deficitExcessifPrec && r.croissanceReelle >= 0) {
      compteControle = Math.max(0, compteControle + pj.ajustementMinimal - (soldeCorrige - soldeCorrigePrec));
    }
    const deficitExcessif = r.soldePublic < -pj.seuilDeficit;
    if (!deficitExcessif) compteControle = 0;
    soldeCorrigePrec = soldeCorrige;
    deficitExcessifPrec = deficitExcessif;
    anneesDepassement = deficitExcessif && compteControle > pj.seuilCompteControle ? anneesDepassement + 1 : 0;
    anneesRecession = r.croissanceReelle < 0 ? anneesRecession + 1 : 0;
    const indice = vote.indiceApres;

    const jauges: JaugesAnnee = {
      soutenabilite: { spread: r.spread, degradations: r.degradations, rompue: r.spread > pj.seuilSpread || r.degradations >= pj.degradationsMax },
      europe: {
        compteControle,
        deficitExcessif,
        avertissement: anneesDepassement > 0,
        rompue: anneesDepassement >= pj.anneesAvantSanction,
      },
      economie: {
        croissanceReelle: r.croissanceReelle,
        chomage: pj.chomageReference - pj.okun * r.ecartPib,
        anneesRecession,
        rompue: anneesRecession >= pj.anneesRecession,
      },
      acceptabilite: { indice, rompue: indice < pj.acceptabilite.seuilCensure },
    };
    annees.push({ resultat: r, vote, jauges });

    const rupture = motifRupture(jauges, pj);
    if (rupture) {
      fin = { type: "rupture", annee: r.annee, ...rupture };
      break;
    }
  }

  return { annees, mesuresAdoptees: mesuresEffectives, fin, profil: profil(annees, mesuresEffectives) };
}

function motifRupture(j: JaugesAnnee, pj: ParametresJauges): { jauge: IdJauge; motif: string } | null {
  if (j.soutenabilite.rompue) {
    return {
      jauge: "soutenabilite",
      motif: j.soutenabilite.degradations >= pj.degradationsMax ? `${j.soutenabilite.degradations} dégradations de la note souveraine` : "écart de taux avec l'Allemagne au-delà du seuil critique",
    };
  }
  if (j.europe.rompue) return { jauge: "europe", motif: "sanction en procédure de déficit excessif" };
  if (j.economie.rompue) return { jauge: "economie", motif: `récession ${j.economie.anneesRecession} années consécutives` };
  if (j.acceptabilite.rompue) return { jauge: "acceptabilite", motif: "motion de censure adoptée" };
  return null;
}

function profil(annees: AnneeJeu[], mesures: Mesure[]): Profil {
  const derniere = annees.at(-1)!.resultat;
  const effort = (famille: "recettes" | "depenses") =>
    mesures.filter((m) => levier(m.levier as LevierId).famille === famille).reduce((s, m) => s + montant(m, derniere.annee), 0);
  const effortRecettes = effort("recettes");
  const effortDepenses = effort("depenses");
  const total = Math.abs(effortRecettes) + Math.abs(effortDepenses);
  return {
    detteFinale: derniere.dette,
    soldeFinal: derniere.soldePublic,
    croissanceCumulee: annees.reduce((acc, a) => acc * (1 + a.resultat.croissanceReelle), 1) - 1,
    effortRecettes,
    effortDepenses,
    partRecettes: total > 0 ? Math.abs(effortRecettes) / total : null,
    ecartDetteObjectif: derniere.dette - derniere.detteObjectif,
    ecartSoldeObjectif: derniere.soldePublic - derniere.soldeObjectif,
  };
}
