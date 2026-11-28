import { describe, expect, it } from "vitest";
import { ALEAS, chocsDepuisEvenements, generateur, jouerPartie, simuler, tirerAleas } from "../src";
import { annees, millesime } from "./outils";

describe("aléas", () => {
  it("même graine, même partie ; graines différentes, parties différentes", () => {
    expect(tirerAleas(42, annees)).toEqual(tirerAleas(42, annees));
    const tirages = new Set(Array.from({ length: 50 }, (_, g) => JSON.stringify(tirerAleas(g, annees).map((e) => [e.annee, e.alea.id]))));
    expect(tirages.size).toBeGreaterThan(10);
  });

  it("le générateur est uniforme sur [0, 1)", () => {
    const h = generateur(7);
    const tirs = Array.from({ length: 20000 }, h);
    expect(Math.min(...tirs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...tirs)).toBeLessThan(1);
    expect(tirs.reduce((s, x) => s + x, 0) / tirs.length).toBeCloseTo(0.5, 1);
  });

  it("sur un long tirage, chaque aléa survient à sa fréquence annoncée", () => {
    const longues = Array.from({ length: 20000 }, (_, k) => 3000 + k);
    const evts = tirerAleas(1, longues);
    for (const a of ALEAS) {
      const freq = evts.filter((e) => e.alea.id === a.id).length / longues.length;
      expect(Math.abs(freq - a.probabilite)).toBeLessThan(0.01);
    }
  });

  it("une récession fait baisser la croissance et creuse le déficit", () => {
    const ref = simuler({ millesime });
    const rec = simuler({ millesime, chocs: chocsDepuisEvenements([{ annee: 2028, alea: ALEAS.find((a) => a.id === "recession")! }]) });
    expect(rec[1]!.croissanceReelle).toBeLessThan(0);
    expect(rec[1]!.soldePublic).toBeLessThan(ref[1]!.soldePublic);
  });

  it("un coût ponctuel ne pèse qu'une année sur le solde primaire, un coût durable toutes les suivantes", () => {
    const ref = simuler({ millesime });
    const ponctuel = simuler({ millesime, chocs: [{ annee: 2028, soldePts: -0.5 }] });
    const durable = simuler({ millesime, chocs: [{ annee: 2028, soldePermanentPts: -0.2 }] });
    expect(ponctuel[1]!.soldePrimaire - ref[1]!.soldePrimaire).toBeCloseTo(-0.005, 9);
    expect(ponctuel[2]!.soldePrimaire - ref[2]!.soldePrimaire).toBeCloseTo(0, 9);
    for (const k of [1, 2, 3, 4]) expect(durable[k]!.soldePrimaire - ref[k]!.soldePrimaire).toBeCloseTo(-0.002, 9);
    expect(durable[0]!.soldePrimaire).toBeCloseTo(ref[0]!.soldePrimaire, 9);
  });

  it("les coûts directs des événements ne sont pas comptés dans l'effet net des mesures", () => {
    const r = simuler({ millesime, chocs: [{ annee: 2027, soldePts: -0.5 }] });
    expect(r[0]!.effetNet).toBeCloseTo(0, 9);
  });

  it("une partie se joue avec les aléas tirés", () => {
    const partie = jouerPartie({ millesime, chocs: chocsDepuisEvenements(tirerAleas(3, annees)) });
    expect(partie.annees.length).toBeGreaterThan(0);
  });
});
