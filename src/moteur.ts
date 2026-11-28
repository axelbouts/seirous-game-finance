import { levier } from "./leviers";
import { scenarioReference } from "./millesime";
import { PARAMETRES_DEFAUT } from "./parametres";
import type { AnneeReference, Canal, Choc, Mesure, Millesime, Parametres, ResultatAnnee } from "./types";

/**
 * - "tendanciel" (défaut du jeu) : au-delà des années officielles, solde primaire figé au niveau de
 *   la dernière année officielle ; c'est au joueur de trouver l'effort.
 * - "objectifs" : la trajectoire annoncée par le Gouvernement.
 */
export type ModeReference = "tendanciel" | "objectifs";

export interface EntreeSimulation {
  millesime: Millesime;
  mesures?: Mesure[];
  chocs?: Choc[];
  parametres?: Parametres;
  reference?: ModeReference;
  /** Interne : calcul de l'effet des chocs sur la dette, sans ajustement de l'ancre des agences. */
  ancreBrute?: boolean;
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

/** Trajectoire tendancielle : solde primaire figé après la dernière année officielle. */
function scenarioTendanciel(millesime: Millesime, objectifs: AnneeReference[], partRefinancement: number): AnneeReference[] {
  // Le figement part de la dernière prévision (l'année du PLF), pas des objectifs annoncés au-delà.
  const aNature = millesime.annees.some((a) => a.nature !== undefined);
  const derniereOfficielle = millesime.annees.reduce(
    (k, a, idx) => ((aNature ? a.nature === "prevision" : a.dette !== undefined) ? idx : k),
    -1,
  );
  if (derniereOfficielle < 0 || derniereOfficielle === objectifs.length - 1) return objectifs;
  const spFige = objectifs[derniereOfficielle]!.soldePrimaire;

  const res = objectifs.slice(0, derniereOfficielle + 1);
  let dettePrec = res.at(-1)!.dette;
  let tauxPrec = res.at(-1)!.tauxApparent;
  for (const o of objectifs.slice(derniereOfficielle + 1)) {
    const g = o.croissanceNominale;
    const tauxApparent = tauxPrec + partRefinancement * (o.tauxOat10 - tauxPrec);
    const chargeInterets = (tauxApparent * dettePrec) / (1 + g);
    const dette = (dettePrec * (1 + tauxApparent)) / (1 + g) - spFige + o.stockFlux;
    res.push({ ...o, tauxApparent, chargeInterets, soldePrimaire: spFige, soldePublic: spFige - chargeInterets, dette });
    dettePrec = dette;
    tauxPrec = tauxApparent;
  }
  return res;
}

export function trajectoires(millesime: Millesime, parametres: Parametres = PARAMETRES_DEFAUT) {
  const objectifs = scenarioReference(millesime, parametres.partRefinancement);
  return { objectifs, tendanciel: scenarioTendanciel(millesime, objectifs, parametres.partRefinancement) };
}

/**
 * Boucle annuelle (spécification, section 5) :
 * mesures → croissance → solde (dont conjoncturel) → dette → note et taux → charge d'intérêts.
 *
 * Les marchés et les agences jugent par rapport à la trajectoire annoncée (objectifs),
 * quel que soit le scénario de départ du joueur.
 *
 * Fonction pure et déterministe : mêmes entrées, mêmes sorties.
 */
export function simuler({
  millesime,
  mesures = [],
  chocs = [],
  parametres = PARAMETRES_DEFAUT,
  reference = "tendanciel",
  ancreBrute = false,
}: EntreeSimulation): ResultatAnnee[] {
  const p = parametres;
  const { objectifs, tendanciel } = trajectoires(millesime, p);
  const ref = reference === "objectifs" ? objectifs : tendanciel;

  // Les agences distinguent un choc subi d'une dérive budgétaire : leur ancre de dette est relevée
  // de l'effet des chocs exogènes sur une trajectoire sans mesure du joueur.
  const effetChocsDette = ref.map(() => 0);
  if (!ancreBrute && chocs.length > 0) {
    const base = { millesime, parametres, reference, ancreBrute: true };
    const avec = simuler({ ...base, chocs });
    const sans = simuler(base);
    avec.forEach((r, t) => (effetChocsDette[t] = Math.max(0, r.dette - sans[t]!.dette)));
  }

  // Mesures en % du PIB de référence, agrégées par canal et par année.
  const mesuresParCanal: Record<Canal, number[]> = { depense: [], menages: [], entreprises: [] };
  ref.forEach((r, t) => {
    for (const c of CANAUX) mesuresParCanal[c][t] = 0;
    for (const m of mesures) {
      mesuresParCanal[levier(m.levier).canal][t]! += (m.montants[r.annee] ?? 0) / r.pibNominal;
    }
  });

  const chocsParAnnee = new Map<number, { taux: number; croissance: number; solde: number; soldePermanent: number }>();
  for (const c of chocs) {
    const prec = chocsParAnnee.get(c.annee) ?? { taux: 0, croissance: 0, solde: 0, soldePermanent: 0 };
    chocsParAnnee.set(c.annee, {
      taux: prec.taux + (c.tauxMarchePts ?? 0) / 100,
      croissance: prec.croissance + (c.croissancePts ?? 0) / 100,
      solde: prec.solde + (c.soldePts ?? 0) / 100,
      soldePermanent: prec.soldePermanent + (c.soldePermanentPts ?? 0) / 100,
    });
  }

  const resultats: ResultatAnnee[] = [];
  let dettePrec = millesime.initial.dette;
  let soldePrec = millesime.initial.soldePublic;
  let ecartPibPrec = 0;
  let ecartTauxApparent = 0;
  let chocCroissance = 0;
  let chocTaux = 0;
  let chocSoldePermanent = 0;
  let degradations = 0;

  ref.forEach((r, t) => {
    const ancre = objectifs[t]!;
    const ancrePrec = t > 0 ? objectifs[t - 1]! : { soldePublic: millesime.initial.soldePublic, dette: millesime.initial.dette };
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
    // Chocs de niveau permanents.
    chocCroissance += choc?.croissance ?? 0;
    chocTaux += choc?.taux ?? 0;
    ecartPib += chocCroissance;

    const g = ((1 + r.croissanceNominale) * (1 + ecartPib)) / (1 + ecartPibPrec) - 1;
    const croissanceReelle = ((1 + r.croissanceReelle) * (1 + ecartPib)) / (1 + ecartPibPrec) - 1;
    const pibNominal = r.pibNominal * (1 + ecartPib);

    // 2. Taux : prime de risque vs trajectoire annoncée + dégradations + chocs, transmis au stock par le refinancement.
    const ecartPrime = prime(p, soldePrec, dettePrec) - prime(p, ancrePrec.soldePublic, ancrePrec.dette);
    const ecartTauxMarche = ecartPrime + p.primeParDegradation * degradations + chocTaux;
    // Le taux apparent de référence intègre déjà la convergence vers l'OAT ; on n'y transmet que l'écart.
    ecartTauxApparent += p.partRefinancement * (ecartTauxMarche - ecartTauxApparent);
    const tauxApparent = r.tauxApparent + ecartTauxApparent;

    // 3. Soldes : référence + mesures ex ante + composante conjoncturelle + coûts directs des événements.
    const effetBrut = CANAUX.reduce((acc, c) => acc + mesuresParCanal[c][t]!, 0);
    chocSoldePermanent += choc?.soldePermanent ?? 0;
    const effetChocs = (choc?.solde ?? 0) + chocSoldePermanent;
    const soldePrimaire = r.soldePrimaire + effetBrut + p.semiElasticiteSolde * ecartPib + effetChocs;
    const chargeInterets = (tauxApparent * dettePrec) / (1 + g);
    const soldePublic = soldePrimaire - chargeInterets;

    // 4. Dette.
    const dette = (dettePrec * (1 + tauxApparent)) / (1 + g) - soldePrimaire + r.stockFlux;

    // 5. Agences : une dégradation par palier de dérive de la dette au-dessus de la trajectoire annoncée,
    //    au plus une par an (les agences ne bougent que d'un cran par revue).
    const paliers = Math.floor(Math.max(0, dette - ancre.dette - effetChocsDette[t]!) / p.paliersDegradation);
    if (paliers > degradations) degradations += 1;

    const tauxMarche = r.tauxOat10 + ecartTauxMarche;
    resultats.push({
      annee: r.annee,
      pibNominal,
      ecartPib,
      croissanceReelle,
      croissanceNominale: g,
      tauxApparent,
      tauxMarche,
      spread: p.spreadReference + (tauxMarche - ancre.tauxOat10),
      degradations,
      chargeInterets,
      soldePrimaire,
      soldePublic,
      dette,
      soldeObjectif: ancre.soldePublic,
      detteObjectif: ancre.dette,
      ecartIG: tauxApparent - g,
      soldePrimaireStabilisant: soldePrimaireStabilisant(dettePrec, tauxApparent, g),
      effetBrut,
      // Hors coûts budgétaires directs des événements (leurs effets sur la croissance et les taux restent inclus).
      effetNet: soldePublic - r.soldePublic - effetChocs,
    });

    dettePrec = dette;
    soldePrec = soldePublic;
    ecartPibPrec = ecartPib;
  });

  return resultats;
}
