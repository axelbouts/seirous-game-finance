import { levier } from "./leviers";
import { scenarioReference } from "./millesime";
import { PARAMETRES_DEFAUT } from "./parametres";
import type { Canal, Choc, Mesure, Millesime, Parametres, ResultatAnnee } from "./types";

export interface EntreeSimulation {
  millesime: Millesime;
  mesures?: Mesure[];
  chocs?: Choc[];
  parametres?: Parametres;
}

const CANAUX: readonly Canal[] = ["depense", "menages", "entreprises"];

/** Prime de risque (fraction) en fonction du déficit et de la dette de l'année précédente. */
function prime(p: Parametres, solde: number, dette: number): number {
  return p.primeParPointDeficit * Math.max(0, -solde) + p.primeParPointDette * dette;
}

/** Solde primaire qui stabilise le ratio de dette : d_{t-1} × (i − g) / (1 + g). */
export function soldePrimaireStabilisant(dettePrec: number, i: number, g: number): number {
  return (dettePrec * (i - g)) / (1 + g);
}

/**
 * Boucle annuelle (spécification, section 5) :
 * mesures → croissance → solde (dont conjoncturel) → dette → taux → charge d'intérêts.
 *
 * Fonction pure et déterministe : mêmes entrées, mêmes sorties.
 */
export function simuler({ millesime, mesures = [], chocs = [], parametres = PARAMETRES_DEFAUT }: EntreeSimulation): ResultatAnnee[] {
  const ref = scenarioReference(millesime);
  const p = parametres;

  // Mesures en % du PIB de référence, agrégées par canal et par année.
  const mesuresParCanal: Record<Canal, number[]> = { depense: [], menages: [], entreprises: [] };
  ref.forEach((r, t) => {
    for (const c of CANAUX) mesuresParCanal[c][t] = 0;
    for (const m of mesures) {
      const montant = m.montants[r.annee] ?? 0;
      mesuresParCanal[levier(m.levier).canal][t]! += montant / r.pibNominal;
    }
  });

  const chocsParAnnee = new Map<number, Choc>();
  for (const c of chocs) {
    const prec = chocsParAnnee.get(c.annee) ?? { annee: c.annee };
    chocsParAnnee.set(c.annee, {
      annee: c.annee,
      tauxMarchePts: (prec.tauxMarchePts ?? 0) + (c.tauxMarchePts ?? 0),
      croissancePts: (prec.croissancePts ?? 0) + (c.croissancePts ?? 0),
    });
  }

  const resultats: ResultatAnnee[] = [];
  let dettePrec = millesime.initial.dette;
  let soldePrec = millesime.initial.soldePublic;
  let detteRefPrec = millesime.initial.dette;
  let soldeRefPrec = millesime.initial.soldePublic;
  let ecartPibPrec = 0;
  let ecartTauxApparent = 0;
  let ecartChocCroissance = 0;
  let ecartChocTaux = 0;

  ref.forEach((r, t) => {
    const choc = chocsParAnnee.get(r.annee);

    // 1. Activité : somme des impulsions passées pondérées par le profil de multiplicateur.
    let ecartPib = 0;
    for (const c of CANAUX) {
      const { impact, persistance } = p.multiplicateurs[c];
      for (let s = 0; s <= t; s++) {
        const impulsion = mesuresParCanal[c][s]! - (s > 0 ? mesuresParCanal[c][s - 1]! : 0);
        ecartPib -= impact * Math.pow(persistance, t - s) * impulsion;
      }
    }
    // Un choc de croissance est un choc de niveau permanent.
    ecartChocCroissance += (choc?.croissancePts ?? 0) / 100;
    ecartPib += ecartChocCroissance;

    const g = ((1 + r.croissanceNominale) * (1 + ecartPib)) / (1 + ecartPibPrec) - 1;
    const pibNominal = r.pibNominal * (1 + ecartPib);

    // 2. Taux : prime de risque relative à la référence, transmise au stock via le refinancement.
    const ecartPrime = prime(p, soldePrec, dettePrec) - prime(p, soldeRefPrec, detteRefPrec);
    // Un choc de taux est permanent : il s'ajoute au taux de marché des années suivantes.
    ecartChocTaux += (choc?.tauxMarchePts ?? 0) / 100;
    const ecartTauxMarche = ecartPrime + ecartChocTaux;
    ecartTauxApparent += p.partRefinancement * (ecartTauxMarche - ecartTauxApparent);
    const tauxApparent = r.tauxApparent + ecartTauxApparent;

    // 3. Soldes : référence + mesures ex ante + composante conjoncturelle.
    const effetBrut = CANAUX.reduce((acc, c) => acc + mesuresParCanal[c][t]!, 0);
    const soldePrimaire = r.soldePrimaire + effetBrut + p.semiElasticiteSolde * ecartPib;
    const chargeInterets = (tauxApparent * dettePrec) / (1 + g);
    const soldePublic = soldePrimaire - chargeInterets;

    // 4. Dette.
    const dette = (dettePrec * (1 + tauxApparent)) / (1 + g) - soldePrimaire + r.stockFlux;

    resultats.push({
      annee: r.annee,
      pibNominal,
      ecartPib,
      croissanceNominale: g,
      tauxApparent,
      tauxMarche: r.tauxOat10 + ecartTauxMarche,
      chargeInterets,
      soldePrimaire,
      soldePublic,
      dette,
      ecartIG: tauxApparent - g,
      soldePrimaireStabilisant: soldePrimaireStabilisant(dettePrec, tauxApparent, g),
      effetBrut,
      effetNet: soldePublic - r.soldePublic,
    });

    dettePrec = dette;
    soldePrec = soldePublic;
    detteRefPrec = r.dette;
    soldeRefPrec = r.soldePublic;
    ecartPibPrec = ecartPib;
  });

  return resultats;
}
