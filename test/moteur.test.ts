import { describe, expect, it } from "vitest";
import { LEVIERS, PARAMETRES_DEFAUT, simuler, soldePrimaireStabilisant, trajectoires, chargerMillesime } from "../src";
import { json, millesime, permanent, POINT } from "./outils";

describe("test de non-régression n° 1 : sans mesure, le moteur retrouve la trajectoire officielle", () => {
  const objectifs = simuler({ millesime, reference: "objectifs" });

  it.each(millesime.annees.filter((a) => a.dette !== undefined))("$annee : solde, dette (et intérêts quand ils sont publiés) à ±0,1 point", (a) => {
    const r = objectifs.find((x) => x.annee === a.annee)!;
    expect(Math.abs(r.soldePublic - a.soldePublic)).toBeLessThan(POINT);
    expect(Math.abs(r.dette - a.dette!)).toBeLessThan(POINT);
    if (a.chargeInterets !== undefined) expect(Math.abs(r.chargeInterets - a.chargeInterets)).toBeLessThan(POINT);
  });

  it("toutes les années : solde annoncé retrouvé, aucun effet parasite", () => {
    objectifs.forEach((r, k) => {
      expect(Math.abs(r.soldePublic - millesime.annees[k]!.soldePublic)).toBeLessThan(POINT);
      expect(r.effetBrut).toBe(0);
      expect(Math.abs(r.ecartPib)).toBeLessThan(1e-12);
      expect(r.degradations).toBe(0);
    });
  });
});

describe("cohérence avec les documents officiels (validation du calage)", () => {
  const { objectifs } = trajectoires(millesime);

  it("le stock-flux calé en 2027 retrouve celui retenu par le HCFP (+0,5 pt) à ±0,1 pt", () => {
    expect(Math.abs(objectifs[0]!.stockFlux - 0.005)).toBeLessThan(POINT);
  });

  it("la règle de refinancement (1/8,5 par an) retrouve le taux apparent 2027 implicite à ±0,05 pt", () => {
    const i2026 = millesime.initial.tauxApparent;
    const predit = i2026 + PARAMETRES_DEFAUT.partRefinancement * (millesime.annees[0]!.tauxOat10 - i2026);
    expect(Math.abs(predit - objectifs[0]!.tauxApparent)).toBeLessThan(0.0005);
  });
});

describe("trajectoire tendancielle (référence du jeu)", () => {
  const { objectifs, tendanciel } = trajectoires(millesime);

  it("identique à la trajectoire officielle sur les années publiées", () => {
    expect(tendanciel[0]).toEqual(objectifs[0]);
  });

  it("au-delà, solde primaire figé : le déficit se creuse sous l'effet des intérêts et la dette dérive", () => {
    for (let k = 1; k < tendanciel.length; k++) {
      expect(tendanciel[k]!.soldePrimaire).toBeCloseTo(tendanciel[0]!.soldePrimaire, 12);
      expect(tendanciel[k]!.soldePublic).toBeLessThan(tendanciel[k - 1]!.soldePublic);
      expect(tendanciel[k]!.dette).toBeGreaterThan(objectifs[k]!.dette);
    }
  });
});

describe("effets de second tour", () => {
  const reference = simuler({ millesime });
  const economies = simuler({ millesime, mesures: [{ levier: "sante_ondam", montants: permanent(10) }] });

  it("une économie réduit l'activité l'année 1, et l'effet net est inférieur à l'effet brut", () => {
    const [an1] = economies;
    expect(an1!.ecartPib).toBeLessThan(0);
    expect(an1!.effetNet).toBeGreaterThan(0);
    expect(an1!.effetNet).toBeLessThan(an1!.effetBrut);
  });

  it("l'effet récessif s'estompe : l'écart de PIB se réduit avec le temps", () => {
    const ecarts = economies.map((r) => Math.abs(r.ecartPib));
    for (let k = 1; k < ecarts.length; k++) expect(ecarts[k]!).toBeLessThan(ecarts[k - 1]!);
  });

  it("la dette peut monter l'année 1 malgré l'effort (effet dénominateur), puis baisse à 5 ans", () => {
    expect(economies[0]!.dette).toBeGreaterThan(reference[0]!.dette);
    expect(economies.at(-1)!.dette).toBeLessThan(reference.at(-1)!.dette);
  });

  it("à montant égal, une baisse de dépense est plus récessive à court terme qu'une hausse d'impôt sur les ménages", () => {
    const impot = simuler({ millesime, mesures: [{ levier: "impot_revenu", montants: permanent(10) }] });
    expect(economies[0]!.ecartPib).toBeLessThan(impot[0]!.ecartPib);
    expect(impot[0]!.effetBrut).toBeCloseTo(economies[0]!.effetBrut, 12);
  });

  it("l'impôt sur les sociétés a un effet plus persistant que l'impôt sur les ménages", () => {
    const is = simuler({ millesime, mesures: [{ levier: "impot_societes", montants: permanent(10) }] });
    const ir = simuler({ millesime, mesures: [{ levier: "impot_revenu", montants: permanent(10) }] });
    expect(is[0]!.ecartPib).toBeGreaterThan(ir[0]!.ecartPib);
    expect(is.at(-1)!.ecartPib).toBeLessThan(ir.at(-1)!.ecartPib);
  });

  it("sans multiplicateurs ni prime de risque, l'effet net égale l'effet brut", () => {
    const zero = { impact: 0, persistance: 0 };
    const p = { ...PARAMETRES_DEFAUT, multiplicateurs: { depense: zero, menages: zero, entreprises: zero }, primeParPointDeficit: 0, primeParPointDette: 0 };
    const [an1] = simuler({ millesime, parametres: p, mesures: [{ levier: "retraites", montants: permanent(10) }] });
    expect(an1!.effetNet).toBeCloseTo(an1!.effetBrut, 12);
  });
});

describe("charge d'intérêts : résultat, pas levier", () => {
  const reference = simuler({ millesime, reference: "objectifs" });
  const choc = simuler({ millesime, reference: "objectifs", chocs: [{ annee: 2027, tauxMarchePts: 1 }] });

  it("un choc de taux se transmet progressivement au taux apparent", () => {
    const ecarts = choc.map((r, k) => r.tauxApparent - reference[k]!.tauxApparent);
    expect(ecarts[0]!).toBeCloseTo(0.01 * PARAMETRES_DEFAUT.partRefinancement, 4);
    for (let k = 1; k < ecarts.length; k++) expect(ecarts[k]!).toBeGreaterThan(ecarts[k - 1]!);
    expect(ecarts.at(-1)!).toBeLessThan(0.01);
  });

  it("la charge d'intérêts et la dette augmentent chaque année", () => {
    choc.forEach((r, k) => {
      expect(r.chargeInterets).toBeGreaterThan(reference[k]!.chargeInterets);
      expect(r.dette).toBeGreaterThan(reference[k]!.dette);
    });
  });

  it("un dérapage budgétaire déclenche une prime de risque et élargit l'écart avec l'Allemagne", () => {
    const relance = simuler({ millesime, reference: "objectifs", mesures: [{ levier: "regalien", montants: permanent(-30) }] });
    expect(relance.at(-1)!.tauxMarche).toBeGreaterThan(reference.at(-1)!.tauxMarche);
    expect(relance.at(-1)!.spread).toBeGreaterThan(PARAMETRES_DEFAUT.spreadReference);
  });

  it("une dérive de la dette au-delà de la trajectoire annoncée provoque des dégradations", () => {
    const passif = simuler({ millesime });
    expect(passif.at(-1)!.degradations).toBeGreaterThan(0);
  });

  it("au plus une dégradation par an, même après un choc violent", () => {
    const r = simuler({ millesime, chocs: [{ annee: 2028, croissancePts: -8 }] });
    r.forEach((a, k) => expect(a.degradations - (k > 0 ? r[k - 1]!.degradations : 0)).toBeLessThanOrEqual(1));
  });
});

describe("indicateurs et robustesse", () => {
  it("solde primaire stabilisant : d(i − g)/(1 + g)", () => {
    expect(soldePrimaireStabilisant(1.2, 0.03, 0.02)).toBeCloseTo((1.2 * 0.01) / 1.02, 12);
  });

  it("le solde primaire stabilisant stabilise effectivement la dette (sans stock-flux)", () => {
    const r = simuler({ millesime })[0]!;
    const dPrec = millesime.initial.dette;
    const d = (dPrec * (1 + r.tauxApparent)) / (1 + r.croissanceNominale) - r.soldePrimaireStabilisant;
    expect(d).toBeCloseTo(dPrec, 12);
  });

  it("13 leviers de niveau 1 : 7 recettes, 6 dépenses", () => {
    expect(LEVIERS).toHaveLength(13);
    expect(LEVIERS.filter((l) => l.famille === "recettes")).toHaveLength(7);
  });

  it("déterministe", () => {
    const entree = { millesime, mesures: [{ levier: "tva" as const, montants: permanent(5) }], chocs: [{ annee: 2028, croissancePts: -1 }] };
    expect(simuler(entree)).toEqual(simuler(entree));
  });

  it("refuse un millésime aux années non contiguës", () => {
    const casse = structuredClone(json);
    casse.annees[1]!.annee = 2030;
    expect(() => chargerMillesime(casse)).toThrow(/non contiguës/);
  });
});
