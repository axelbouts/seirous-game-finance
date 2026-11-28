import type { AnneeReference, Millesime } from "./types";

/** Format du fichier JSON : ratios et taux en %, PIB en Md€. */
export interface MillesimeJson {
  nom: string;
  sources: string[];
  initial: { annee: number; pibNominal: number; dette: number; soldePublic: number };
  annees: Array<{
    annee: number;
    croissanceReelle: number;
    deflateur: number;
    soldePublic: number;
    chargeInterets: number;
    dette: number;
    tauxOat10: number;
    statut: string;
  }>;
}

const pct = (x: number) => x / 100;

function verifier(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(`Millésime invalide : ${message}`);
}

export function chargerMillesime(json: MillesimeJson): Millesime {
  verifier(json.annees.length > 0, "aucune année");
  verifier(json.initial.pibNominal > 0, "PIB initial non positif");
  json.annees.forEach((a, k) => {
    verifier(a.annee === json.initial.annee + k + 1, `années non contiguës (${a.annee})`);
    for (const champ of ["croissanceReelle", "deflateur", "soldePublic", "chargeInterets", "dette", "tauxOat10"] as const) {
      verifier(Number.isFinite(a[champ]), `${champ} manquant en ${a.annee}`);
    }
    verifier(a.chargeInterets >= 0, `charge d'intérêts négative en ${a.annee}`);
    verifier(a.dette > 0, `dette non positive en ${a.annee}`);
  });

  return {
    nom: json.nom,
    sources: json.sources,
    initial: {
      annee: json.initial.annee,
      pibNominal: json.initial.pibNominal,
      dette: pct(json.initial.dette),
      soldePublic: pct(json.initial.soldePublic),
    },
    annees: json.annees.map((a) => ({
      ...a,
      croissanceReelle: pct(a.croissanceReelle),
      deflateur: pct(a.deflateur),
      soldePublic: pct(a.soldePublic),
      chargeInterets: pct(a.chargeInterets),
      dette: pct(a.dette),
      tauxOat10: pct(a.tauxOat10),
    })),
  };
}

/**
 * Dérive le scénario de référence : PIB nominal, solde primaire, taux apparent
 * implicite et ajustements stock-flux calés pour que l'équation de dette
 * retrouve exactement la dette du millésime.
 */
export function scenarioReference(m: Millesime): AnneeReference[] {
  let pib = m.initial.pibNominal;
  let dettePrec = m.initial.dette;
  return m.annees.map((a) => {
    const g = (1 + a.croissanceReelle) * (1 + a.deflateur) - 1;
    pib *= 1 + g;
    const detteActualisee = dettePrec / (1 + g);
    const tauxApparent = a.chargeInterets / detteActualisee;
    const soldePrimaire = a.soldePublic + a.chargeInterets;
    // d_t = d_{t-1}(1+i)/(1+g) − sp + sf  ⇒  sf = d_t − d_{t-1}/(1+g) + solde
    const stockFlux = a.dette - detteActualisee + a.soldePublic;
    dettePrec = a.dette;
    return { ...a, croissanceNominale: g, pibNominal: pib, soldePrimaire, tauxApparent, stockFlux };
  });
}
