import { chocsDepuisEvenements, tirerAleas, type Evenement } from "./aleas";
import { jouerPartie, PARAMETRES_JAUGES_DEFAUT, type AnneeJeu, type Fin, type ParametresJauges, type Partie } from "./jauges";
import { REGLAGES } from "./reglages";
import type { LevierId, Mesure, Millesime, Parametres } from "./types";
import type { Decision } from "./vote";

/**
 * Partie au tour par tour (spécification, section 7) : briefing → arbitrages → vote → bilan.
 *
 * L'état est rejoué à partir de l'historique des choix : aucune mutation, une partie se
 * sauvegarde et se partage comme un simple objet (historique, décisions, graine).
 */
export type Reglages = Partial<Record<LevierId, number>>;

/** Réglages choisis par le joueur, par année. Une année absente reprend les réglages de la précédente. */
export type Historique = Partial<Record<number, Reglages>>;

/** Complète l'historique : chaque année reprend les réglages de la précédente, puis les références. */
export function reglagesParAnnee(historique: Historique, annees: number[]): Record<number, Reglages> {
  const res: Record<number, Reglages> = {};
  let courant: Reglages = Object.fromEntries(REGLAGES.map((r) => [r.levier, r.reference]));
  for (const a of annees) {
    courant = { ...courant, ...(historique[a] ?? {}) };
    res[a] = courant;
  }
  return res;
}

/**
 * Convertit l'historique en mesures (Md€ par année).
 * - niveau : montant de l'année = écart à la référence de la valeur choisie cette année-là ;
 * - rythme : les écarts annuels se cumulent.
 */
export function mesuresDepuisHistorique(historique: Historique, annees: number[]): Mesure[] {
  const parAnnee = reglagesParAnnee(historique, annees);
  const mesures: Mesure[] = [];
  for (const r of REGLAGES) {
    let cumul = 0;
    const montants: Record<number, number> = {};
    for (const a of annees) {
      const ecart = ((parAnnee[a]![r.levier] ?? r.reference) - r.reference) * r.rendement * r.sens;
      cumul += ecart;
      montants[a] = Math.round((r.mode === "rythme" ? cumul : ecart) * 100) / 100;
    }
    if (Object.values(montants).some((m) => m !== 0)) mesures.push({ levier: r.levier, montants });
  }
  return mesures;
}

export interface EntreeTour {
  millesime: Millesime;
  historique: Historique;
  decisions?: Partial<Record<number, Decision>>;
  /** Graine des aléas ; absente = partie sans aléas. */
  graine?: number;
  /** Dernière année dont les événements sont connus (l'année en cours de jeu). */
  anneeRevelee: number;
  /** Dernière année entièrement jouée (votée et exécutée) ; avant la première année : initial.annee. */
  anneeJouee: number;
  parametres?: Parametres;
  parametresJauges?: ParametresJauges;
}

export interface EtatTour {
  /** Années jouées, avec résultats, vote et jauges. */
  joues: AnneeJeu[];
  /** Rupture survenue pendant une année jouée, sinon null. */
  fin: Fin | null;
  /** La partie complète si le joueur garde ses derniers réglages et qu'aucun nouvel aléa ne survient. */
  projection: Partie;
  /** Événements connus du joueur (jusqu'à l'année révélée). */
  evenements: Evenement[];
  /** Tous les événements tirés, y compris futurs : réservé au moteur et aux tests. */
  tirage: Evenement[];
}

export function etatPartie(e: EntreeTour): EtatTour {
  const annees = e.millesime.annees.map((a) => a.annee);
  const tirage = e.graine === undefined ? [] : tirerAleas(e.graine, annees);
  const evenements = tirage.filter((ev) => ev.annee <= e.anneeRevelee);
  const projection = jouerPartie(
    {
      millesime: e.millesime,
      mesures: mesuresDepuisHistorique(e.historique, annees),
      decisions: e.decisions,
      chocs: chocsDepuisEvenements(evenements),
      parametres: e.parametres,
    },
    e.parametresJauges ?? PARAMETRES_JAUGES_DEFAUT,
  );
  const joues = projection.annees.filter((a) => a.resultat.annee <= e.anneeJouee);
  const fin = projection.fin.type === "rupture" && projection.fin.annee <= e.anneeJouee ? projection.fin : null;
  return { joues, fin, projection, evenements, tirage };
}
