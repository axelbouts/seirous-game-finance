import { describe, expect, it } from "vitest";
import { coutDeltas, PARAMETRES_JAUGES_DEFAUT, poidsPolitique, voterBudgets, type Mesure } from "../src";
import { annees, rampe } from "./outils";

const p = PARAMETRES_JAUGES_DEFAUT.acceptabilite;
const total = (d: Partial<Record<string, number>>) => Object.values(d).reduce<number>((acc, x) => acc + (x ?? 0), 0);

describe("vote du budget", () => {
  it("un budget modeste est adopté tel quel", () => {
    const { votes, mesuresEffectives } = voterBudgets([{ levier: "niches", montants: rampe([5, 10, 15, 20, 25]) }], annees, p);
    expect(votes.every((v) => v.issue === "adopte")).toBe(true);
    expect(mesuresEffectives[0]!.montants[2031]).toBe(25);
  });

  it("sans mesure nouvelle, rien ne bouge", () => {
    const { votes } = voterBudgets([], annees, p);
    expect(votes.every((v) => v.issue === "adopte" && v.indiceApres === p.initial)).toBe(true);
  });

  it("le Parlement retire d'abord le levier le plus impopulaire et s'arrête au seuil d'adoption", () => {
    expect(poidsPolitique("tva", p)).toBeGreaterThan(poidsPolitique("impot_societes", p));
    const mesures: Mesure[] = [
      { levier: "tva", montants: { 2027: 60 } },
      { levier: "impot_societes", montants: { 2027: 10 } },
    ];
    const [v] = voterBudgets(mesures, [2027], p).votes;
    expect(v!.issue).toBe("amende");
    expect(v!.adopte.impot_societes).toBe(10);
    expect(v!.adopte.tva!).toBeLessThan(60);
    expect(v!.indiceApres).toBeCloseTo(p.seuilAdoption, 9);
    expect(v!.retire).toBeCloseTo(60 - v!.adopte.tva!, 9);
  });

  it("un relâchement populaire n'est jamais retiré", () => {
    const mesures: Mesure[] = [
      { levier: "tva", montants: { 2027: 60 } },
      { levier: "impot_revenu", montants: { 2027: -5 } },
    ];
    const [v] = voterBudgets(mesures, [2027], p).votes;
    expect(v!.adopte.impot_revenu).toBe(-5);
  });

  it("ce qui est retiré une année est re-proposé l'année suivante", () => {
    const { votes } = voterBudgets([{ levier: "tva", montants: { 2027: 60, 2028: 60 } }], [2027, 2028], p);
    expect(votes[0]!.issue).toBe("amende");
    expect(votes[1]!.propose.tva).toBeCloseTo(votes[0]!.retire, 9);
  });

  it("le 49.3 fait tout passer contre un coût politique supplémentaire", () => {
    const mesures: Mesure[] = [{ levier: "tva", montants: { 2027: 60 } }];
    const [v] = voterBudgets(mesures, [2027], p, { 2027: "forcer" }).votes;
    expect(v!.issue).toBe("force");
    expect(v!.adopte.tva).toBe(60);
    expect(v!.indiceApres).toBeCloseTo(p.initial - coutDeltas({ tva: 60 }, p) - p.coutForce, 9);
  });

  it("sous le seuil d'adoption, le budget est rejeté : loi spéciale, aucune mesure nouvelle", () => {
    const mesures: Mesure[] = [{ levier: "tva", montants: { 2027: 60, 2028: 80 } }];
    const { votes, mesuresEffectives } = voterBudgets(mesures, [2027, 2028], p, { 2027: "forcer" });
    expect(votes[1]!.indiceAvant).toBeLessThan(p.seuilAdoption);
    expect(votes[1]!.issue).toBe("rejete");
    expect(total(votes[1]!.adopte)).toBe(0);
    expect(mesuresEffectives[0]!.montants[2028]).toBe(60);
  });
});
