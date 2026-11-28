import { levier, LEVIERS } from "./leviers";
import type { LevierId, Mesure } from "./types";

/**
 * Vote du budget (spécification, section 7). Déterministe : le Parlement réagit à l'indice
 * d'acceptabilité, qui ne dépend que des mesures. Les seuils sont des hypothèses publiées.
 */
export type Decision = "accepter" | "forcer";
export type Issue = "adopte" | "amende" | "rejete" | "force";

export interface ParametresAcceptabilite {
  initial: number;
  /** Censure si l'indice passe sous ce seuil. */
  seuilCensure: number;
  /** Points perdus par Md€ de durcissement, à visibilité et part de population touchée maximales. */
  coutParMd: number;
  /** Un relâchement rapporte cette fraction du coût équivalent. */
  gainRelachement: number;
  /** Retour annuel vers l'état initial (oubli, lune de miel). */
  retour: number;
  /** Le Parlement adopte tant que l'indice reste au-dessus de ce seuil après le vote. */
  seuilAdoption: number;
  /** Coût politique du 49.3. */
  coutForce: number;
}

export interface VoteAnnee {
  annee: number;
  issue: Issue;
  /** Nouvelles mesures proposées et adoptées, en Md€ (variation de niveau par levier). */
  propose: Partial<Record<LevierId, number>>;
  adopte: Partial<Record<LevierId, number>>;
  /** Montant de durcissement retiré par le Parlement, en Md€. */
  retire: number;
  indiceAvant: number;
  indiceApres: number;
}

/** Points d'acceptabilité perdus par Md€ de durcissement sur ce levier. */
export function poidsPolitique(id: LevierId, p: ParametresAcceptabilite): number {
  const l = levier(id);
  return p.coutParMd * l.visibilite * Math.sqrt(l.touches);
}

/** Coût politique d'un ensemble de variations (Md€ par levier). Négatif = gain. */
export function coutDeltas(deltas: Partial<Record<LevierId, number>>, p: ParametresAcceptabilite): number {
  let cout = 0;
  for (const [id, delta] of Object.entries(deltas) as [LevierId, number][]) {
    const poids = poidsPolitique(id, p);
    cout += delta > 0 ? poids * delta : poids * p.gainRelachement * delta;
  }
  return cout;
}

/** Le Parlement retire d'abord les durcissements les plus impopulaires, jusqu'à tenir dans `coutMax`. */
function amender(deltas: Partial<Record<LevierId, number>>, coutMax: number, p: ParametresAcceptabilite) {
  const adopte = { ...deltas };
  let exces = coutDeltas(adopte, p) - coutMax;
  const durcissements = (Object.keys(adopte) as LevierId[])
    .filter((id) => adopte[id]! > 0)
    .sort((a, b) => poidsPolitique(b, p) - poidsPolitique(a, p));
  let retire = 0;
  for (const id of durcissements) {
    if (exces <= 1e-9) break;
    const poids = poidsPolitique(id, p);
    const reduction = Math.min(adopte[id]!, exces / poids);
    adopte[id] = adopte[id]! - reduction;
    retire += reduction;
    exces -= reduction * poids;
  }
  return { adopte, retire };
}

const montant = (m: Mesure | undefined, annee: number) => m?.montants[annee] ?? 0;

/**
 * Fait voter chaque budget annuel. Le plan du joueur fixe des niveaux de mesures ; ce que le
 * Parlement retire une année reste à refaire voter l'année suivante.
 */
export function voterBudgets(
  mesures: Mesure[],
  annees: number[],
  p: ParametresAcceptabilite,
  decisions: Partial<Record<number, Decision>> = {},
): { mesuresEffectives: Mesure[]; votes: VoteAnnee[] } {
  const plan = new Map(mesures.map((m) => [m.levier, m]));
  const effectif = new Map<LevierId, Record<number, number>>();
  const niveau = (id: LevierId, annee: number) => effectif.get(id)?.[annee] ?? 0;
  const votes: VoteAnnee[] = [];
  let indice = p.initial;

  annees.forEach((annee, k) => {
    const precedente = k > 0 ? annees[k - 1]! : annee - 1;
    indice += p.retour * (p.initial - indice);
    const indiceAvant = indice;

    const propose: Partial<Record<LevierId, number>> = {};
    for (const l of LEVIERS) {
      const delta = montant(plan.get(l.id), annee) - niveau(l.id, precedente);
      if (Math.abs(delta) > 1e-9) propose[l.id] = delta;
    }
    const coutComplet = coutDeltas(propose, p);

    let issue: Issue;
    let adopte: Partial<Record<LevierId, number>>;
    let retire = 0;
    if (Object.keys(propose).length === 0 || indice - coutComplet >= p.seuilAdoption) {
      issue = "adopte";
      adopte = propose;
      indice -= coutComplet;
    } else if (decisions[annee] === "forcer") {
      issue = "force";
      adopte = propose;
      indice -= coutComplet + p.coutForce;
    } else if (indice > p.seuilAdoption) {
      issue = "amende";
      ({ adopte, retire } = amender(propose, indice - p.seuilAdoption, p));
      indice -= coutDeltas(adopte, p);
    } else {
      // Loi spéciale : le budget précédent est reconduit, aucune mesure nouvelle.
      issue = "rejete";
      adopte = {};
      retire = Object.values(propose).reduce((s, d) => s + Math.max(0, d!), 0);
    }
    indice = Math.min(100, indice);

    for (const l of LEVIERS) {
      const niveaux = effectif.get(l.id) ?? {};
      niveaux[annee] = niveau(l.id, precedente) + (adopte[l.id] ?? 0);
      effectif.set(l.id, niveaux);
    }
    votes.push({ annee, issue, propose, adopte, retire, indiceAvant, indiceApres: indice });
  });

  const mesuresEffectives: Mesure[] = [...effectif.entries()]
    .filter(([, niveaux]) => Object.values(niveaux).some((v) => Math.abs(v) > 1e-9))
    .map(([id, montants]) => ({ levier: id, montants }));
  return { mesuresEffectives, votes };
}
