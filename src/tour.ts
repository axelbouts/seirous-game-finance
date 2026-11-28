import { chocsDepuisEvenements, tirerAleas, type Evenement } from "./aleas";
import { jouerPartie, PARAMETRES_JAUGES_DEFAUT, type AnneeJeu, type Fin, type ParametresJauges, type Partie } from "./jauges";
import { mesuresDepuisHistorique, type Historique } from "./reglages";
import type { Millesime, Parametres } from "./types";
import type { Decision } from "./vote";

/**
 * Partie au tour par tour (spécification, section 7) : briefing → arbitrages → vote → bilan.
 *
 * L'état est rejoué à partir de l'historique des choix : aucune mutation, une partie se
 * sauvegarde et se partage comme un simple objet (historique, décisions, graine).
 * L'historique et sa conversion en mesures sont dans `reglages.ts`.
 */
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
