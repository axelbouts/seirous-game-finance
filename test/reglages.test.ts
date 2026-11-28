import { describe, expect, it } from "vitest";
import { LEVIERS, mesuresDepuisReglages, reglage, REGLAGES } from "../src";
import { annees } from "./outils";

const en2031 = (m: ReturnType<typeof mesuresDepuisReglages>) => m[0]!.montants[2031]!;

describe("réglages en unités de politique publique", () => {
  it("chacun des 13 leviers a un réglage, avec la référence dans sa plage", () => {
    expect(REGLAGES.map((r) => r.levier).sort()).toEqual(LEVIERS.map((l) => l.id).sort());
    for (const r of REGLAGES) {
      expect(r.reference).toBeGreaterThanOrEqual(r.min);
      expect(r.reference).toBeLessThanOrEqual(r.max);
    }
  });

  it("à la référence, aucune mesure", () => {
    const valeurs = Object.fromEntries(REGLAGES.map((r) => [r.levier, r.reference]));
    expect(mesuresDepuisReglages(valeurs, annees)).toEqual([]);
  });

  it("TVA à 21 % : +7 Md€, montée progressive par cinquièmes ou immédiate", () => {
    expect(en2031(mesuresDepuisReglages({ tva: 21 }, annees))).toBeCloseTo(7, 9);
    expect(mesuresDepuisReglages({ tva: 21 }, annees)[0]!.montants[2027]).toBeCloseTo(1.4, 9);
    expect(mesuresDepuisReglages({ tva: 21 }, annees, "immediate")[0]!.montants[2027]).toBeCloseTo(7, 9);
  });

  it("une baisse d'impôt est un relâchement (montant négatif)", () => {
    expect(en2031(mesuresDepuisReglages({ impot_societes: 20 }, annees))).toBeCloseTo(-10, 9);
  });

  it("un réglage de rythme se cumule : l'ONDAM à 1,9 %/an économise 2,8 Md€ la 1re année, 14 Md€ la 5e", () => {
    const [m] = mesuresDepuisReglages({ sante_ondam: 1.9 }, annees);
    expect(m!.montants[2027]).toBeCloseTo(2.8, 9);
    expect(m!.montants[2031]).toBeCloseTo(14, 9);
  });

  it("le cumul ne dépend pas du mode de montée en charge", () => {
    expect(mesuresDepuisReglages({ retraites: 1 }, annees, "immediate")).toEqual(mesuresDepuisReglages({ retraites: 1 }, annees));
  });

  it("dépense : plus de moyens creuse le solde", () => {
    expect(en2031(mesuresDepuisReglages({ regalien: 2 }, annees))).toBeLessThan(0);
    expect(reglage("regalien").sens).toBe(-1);
  });
});
