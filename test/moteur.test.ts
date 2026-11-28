import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chargerMillesime, LEVIERS, PARAMETRES_DEFAUT, simuler, soldePrimaireStabilisant, type MillesimeJson } from "../src";

const json: MillesimeJson = JSON.parse(readFileSync(new URL("../data/millesime-plf2027.json", import.meta.url), "utf8"));
const millesime = chargerMillesime(json);
const annees = millesime.annees.map((a) => a.annee);
const permanent = (montant: number) => Object.fromEntries(annees.map((a) => [a, montant]));
const POINT = 0.001; // 0,1 point de PIB

describe("test de non-régression n° 1 : sans mesure, le moteur retrouve la trajectoire du millésime", () => {
  const reference = simuler({ millesime });
  it.each(millesime.annees)("$annee : solde et dette à ±0,1 point", (a) => {
    const r = reference.find((x) => x.annee === a.annee)!;
    expect(Math.abs(r.soldePublic - a.soldePublic)).toBeLessThan(POINT);
    expect(Math.abs(r.dette - a.dette)).toBeLessThan(POINT);
    expect(Math.abs(r.chargeInterets - a.chargeInterets)).toBeLessThan(POINT);
    expect(r.effetBrut).toBe(0);
    expect(Math.abs(r.ecartPib)).toBeLessThan(1e-12);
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

  it("des multiplicateurs nuls ramènent l'effet net à l'effet brut (hors intérêts)", () => {
    const zero = { impact: 0, persistance: 0 };
    const p = { ...PARAMETRES_DEFAUT, multiplicateurs: { depense: zero, menages: zero, entreprises: zero }, primeParPointDeficit: 0, primeParPointDette: 0 };
    const [an1] = simuler({ millesime, parametres: p, mesures: [{ levier: "retraites", montants: permanent(10) }] });
    expect(an1!.effetNet).toBeCloseTo(an1!.effetBrut, 12);
  });
});

describe("charge d'intérêts : résultat, pas levier", () => {
  const reference = simuler({ millesime });
  const choc = simuler({ millesime, chocs: [{ annee: 2027, tauxMarchePts: 1 }] });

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

  it("un dérapage budgétaire déclenche une prime de risque", () => {
    const relance = simuler({ millesime, mesures: [{ levier: "regalien", montants: permanent(-30) }] });
    expect(relance.at(-1)!.tauxMarche).toBeGreaterThan(reference.at(-1)!.tauxMarche);
  });
});

describe("indicateurs et robustesse", () => {
  it("solde primaire stabilisant : d(i − g)/(1 + g)", () => {
    expect(soldePrimaireStabilisant(1.2, 0.03, 0.02)).toBeCloseTo((1.2 * 0.01) / 1.02, 12);
  });

  it("le solde primaire stabilisant stabilise effectivement la dette (sans stock-flux)", () => {
    const r = simuler({ millesime })[0]!;
    const dPrec = millesime.initial.dette;
    const g = r.croissanceNominale;
    const d = (dPrec * (1 + r.tauxApparent)) / (1 + g) - r.soldePrimaireStabilisant;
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
