import { PARAMETRES_DEFAUT } from "./parametres";
import type { AnneeReference, Millesime } from "./types";

/** Format du fichier JSON : ratios et taux en %, PIB en Md€. */
export interface MillesimeJson {
  nom: string;
  sources: string[];
  initial: {
    annee: number;
    pibNominal: number;
    dette: number;
    soldePublic: number;
    chargeInterets: number;
    /** Dette de fin d'année précédente et croissance nominale de l'année initiale : taux apparent initial exact. */
    detteAnneePrecedente: number;
    croissanceNominale: number;
  };
  annees: Array<{
    annee: number;
    croissanceReelle: number;
    deflateur: number;
    soldePublic: number;
    /** Absente : déduite du taux OAT via le refinancement. */
    chargeInterets?: number;
    /** Absente : calculée par le moteur avec `stockFlux`. */
    dette?: number;
    /** Utilisé seulement si `dette` est absente (0 par défaut). */
    stockFlux?: number;
    tauxOat10: number;
    statut: string;
    nature?: "prevision" | "objectif" | "hypothese";
  }>;
}

const pct = (x: number) => x / 100;
const pctOpt = (x: number | undefined) => (x === undefined ? undefined : x / 100);

function verifier(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(`Millésime invalide : ${message}`);
}

export function chargerMillesime(json: MillesimeJson): Millesime {
  verifier(json.annees.length > 0, "aucune année");
  verifier(json.initial.pibNominal > 0, "PIB initial non positif");
  verifier(json.initial.dette > 0 && json.initial.chargeInterets >= 0, "situation initiale incomplète");
  json.annees.forEach((a, k) => {
    verifier(a.annee === json.initial.annee + k + 1, `années non contiguës (${a.annee})`);
    for (const champ of ["croissanceReelle", "deflateur", "soldePublic", "tauxOat10"] as const) {
      verifier(Number.isFinite(a[champ]), `${champ} manquant en ${a.annee}`);
    }
    verifier(a.chargeInterets === undefined || a.chargeInterets >= 0, `charge d'intérêts négative en ${a.annee}`);
    verifier(a.dette === undefined || a.dette > 0, `dette non positive en ${a.annee}`);
  });

  return {
    nom: json.nom,
    sources: json.sources,
    initial: {
      annee: json.initial.annee,
      pibNominal: json.initial.pibNominal,
      dette: pct(json.initial.dette),
      soldePublic: pct(json.initial.soldePublic),
      chargeInterets: pct(json.initial.chargeInterets),
      tauxApparent: pct(json.initial.chargeInterets) / (pct(json.initial.detteAnneePrecedente) / (1 + pct(json.initial.croissanceNominale))),
    },
    annees: json.annees.map((a) => ({
      annee: a.annee,
      statut: a.statut,
      nature: a.nature,
      croissanceReelle: pct(a.croissanceReelle),
      deflateur: pct(a.deflateur),
      soldePublic: pct(a.soldePublic),
      chargeInterets: pctOpt(a.chargeInterets),
      dette: pctOpt(a.dette),
      stockFlux: pctOpt(a.stockFlux),
      tauxOat10: pct(a.tauxOat10),
    })),
  };
}

/**
 * Dérive le scénario de référence complet :
 * - taux apparent : implicite si la charge d'intérêts est donnée, sinon convergence vers l'OAT
 *   au rythme du refinancement ;
 * - stock-flux : calé pour retrouver la dette publiée si elle est donnée, sinon pris tel quel
 *   et la dette est calculée.
 */
export function scenarioReference(m: Millesime, partRefinancement = PARAMETRES_DEFAUT.partRefinancement): AnneeReference[] {
  const { initial } = m;
  let pib = initial.pibNominal;
  let dettePrec = initial.dette;
  let tauxPrec = initial.tauxApparent;

  return m.annees.map((a) => {
    const g = (1 + a.croissanceReelle) * (1 + a.deflateur) - 1;
    pib *= 1 + g;
    const detteActualisee = dettePrec / (1 + g);

    const tauxApparent =
      a.chargeInterets !== undefined
        ? a.chargeInterets / detteActualisee
        : tauxPrec + partRefinancement * (a.tauxOat10 - tauxPrec);
    const chargeInterets = tauxApparent * detteActualisee;
    const soldePrimaire = a.soldePublic + chargeInterets;

    // d_t = d_{t-1}(1+i)/(1+g) − sp + sf  ⇔  d_t = d_{t-1}/(1+g) − solde + sf
    const stockFlux = a.dette !== undefined ? a.dette - detteActualisee + a.soldePublic : (a.stockFlux ?? 0);
    const dette = a.dette ?? detteActualisee - a.soldePublic + stockFlux;

    dettePrec = dette;
    tauxPrec = tauxApparent;
    return {
      annee: a.annee,
      statut: a.statut,
      nature: a.nature,
      croissanceReelle: a.croissanceReelle,
      deflateur: a.deflateur,
      soldePublic: a.soldePublic,
      tauxOat10: a.tauxOat10,
      chargeInterets,
      dette,
      croissanceNominale: g,
      pibNominal: pib,
      soldePrimaire,
      tauxApparent,
      stockFlux,
    };
  });
}
