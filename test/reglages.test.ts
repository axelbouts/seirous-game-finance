import { describe, expect, it } from "vitest";
import { LEVIERS, mesuresDepuisHistorique, mesuresDepuisReglages, montantsParSousLevier, reglage, REGLAGES, reglagesDuLevier } from "../src";
import { annees } from "./outils";

const en2031 = (m: ReturnType<typeof mesuresDepuisReglages>) => m[0]!.montants[2031]!;

describe("réglages en unités de politique publique", () => {
  it("chacun des 13 leviers a un réglage principal, et chaque réglage sa référence dans sa plage", () => {
    for (const l of LEVIERS) expect(reglagesDuLevier(l.id)[0]!.id).toBe(l.id);
    expect(new Set(REGLAGES.map((r) => r.id)).size).toBe(REGLAGES.length);
    expect(REGLAGES.length).toBeGreaterThanOrEqual(40);
    for (const r of REGLAGES) {
      expect(r.reference).toBeGreaterThanOrEqual(r.min);
      expect(r.reference).toBeLessThanOrEqual(r.max);
    }
  });

  it("à la référence, aucune mesure", () => {
    const valeurs = Object.fromEntries(REGLAGES.map((r) => [r.id, r.reference]));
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

describe("niveau 2 : sous-leviers", () => {
  it("les sous-leviers d'un même levier s'additionnent dans une seule mesure", () => {
    const mesures = mesuresDepuisReglages({ tva: 21, tva_reduit: 6.5 }, annees, "immediate");
    expect(mesures).toHaveLength(1);
    expect(mesures[0]!.levier).toBe("tva");
    expect(mesures[0]!.montants[2027]).toBeCloseTo(7 + 2.3, 9);
  });

  it("supprimer l'abattement des retraités, déjà plafonné à 3 000 € par le PLF 2027, rapporte son coût officiel de 4,7 Md€", () => {
    const [m] = mesuresDepuisReglages({ ir_abattement_retraites: 0 }, annees, "immediate");
    expect(m!.levier).toBe("impot_revenu");
    expect(m!.montants[2027]).toBeCloseTo(4.71, 2);
  });

  it("revenir au plafond de 4 439 € coûte environ 1,4 Md€, symétrique de l'économie du PLF 2027 (article 3)", () => {
    const [m] = mesuresDepuisReglages({ ir_abattement_retraites: 4450 }, annees, "immediate");
    expect(m!.montants[2027]).toBeCloseTo(-1.41, 1);
  });

  it("ne pas indexer le barème une année rapporte près de 4 Md€, durablement (PLF 2027, article 2)", () => {
    const montants = montantsParSousLevier({ 2027: { ir_indexation_bareme: 2.1 }, 2028: { ir_indexation_bareme: 0 } }, annees).get("ir_indexation_bareme")!;
    expect(montants[2027]!).toBeCloseTo(4, 0);
    expect(montants[2031]).toBe(montants[2027]);
  });

  it("l'âge légal monte en charge sur 4 ans", () => {
    const montants = montantsParSousLevier({ 2027: { age_legal: 63.75 } }, annees).get("age_legal")!;
    expect([2027, 2028, 2029, 2030, 2031].map((a) => montants[a])).toEqual([2.25, 4.5, 6.75, 9, 9]);
  });

  it("revenir sur une mesure à montée lente la défait progressivement", () => {
    const montants = montantsParSousLevier({ 2027: { age_legal: 63.75 }, 2029: { age_legal: 62.75 } }, annees).get("age_legal")!;
    expect(montants[2028]).toBe(4.5);
    expect(montants[2029]!).toBeLessThan(4.5);
    expect(montants[2029]!).toBeGreaterThan(0);
  });

  it("un sous-levier de dépense en hausse creuse le solde", () => {
    const [m] = mesuresDepuisHistorique({ 2027: { defense: 2 } }, annees);
    expect(m!.montants[2031]!).toBeLessThan(0);
  });
});
