import { describe, expect, it } from "vitest";
import { etatPartie, mesuresDepuisHistorique, ordreDesPartis, PARTIS, politiqueDuParti, reglagesDeReference, retoursApresUnAn, verifierPartis } from "../src";
import { millesime } from "./outils";

describe("conseil des partis", () => {
  it("chaque proposition vise un réglage existant, dans sa plage, sur son pas, et change quelque chose", () => {
    expect(verifierPartis()).toEqual([]);
  });

  it("même traitement pour tous : 3 à 4 mesures, une source, des identifiants uniques", () => {
    expect(new Set(PARTIS.map((p) => p.id)).size).toBe(PARTIS.length);
    for (const p of PARTIS) {
      expect(p.propositions.length).toBeGreaterThanOrEqual(3);
      expect(p.propositions.length).toBeLessThanOrEqual(4);
      expect(p.source.length).toBeGreaterThan(10);
      expect(new Set(p.propositions.map((x) => x.reglage)).size).toBe(p.propositions.length);
    }
  });

  it("suivre un parti : ses réglages, le reste à la référence", () => {
    const r = politiqueDuParti("rn");
    expect(r.age_legal).toBe(62);
    expect(r.tva).toBe(reglagesDeReference().tva);
  });

  it("une année blanche ne dure qu'un an : ses réglages reviennent à la référence l'année suivante", () => {
    const retours = retoursApresUnAn("modem");
    expect(Object.keys(retours).sort()).toEqual(["aides_transferts", "ir_indexation_bareme", "retraites"]);
    const ponctuel = mesuresDepuisHistorique({ 2027: politiqueDuParti("modem"), 2028: retours }, [2027, 2028, 2029, 2030, 2031]);
    const permanent = mesuresDepuisHistorique({ 2027: politiqueDuParti("modem") }, [2027, 2028, 2029, 2030, 2031]);
    const total = (m: typeof ponctuel) => m.reduce((s, x) => s + (x.montants[2031] ?? 0), 0);
    expect(total(ponctuel)).toBeLessThan(total(permanent) / 2);
  });

  it("l'ordre de présentation est mélangé, mais stable pour une même partie", () => {
    expect(ordreDesPartis(7).map((p) => p.id)).toEqual(ordreDesPartis(7).map((p) => p.id));
    const premiers = new Set(Array.from({ length: 40 }, (_, g) => ordreDesPartis(g)[0]!.id));
    expect(premiers.size).toBeGreaterThan(3);
    expect([...ordreDesPartis(3).map((p) => p.id)].sort()).toEqual(PARTIS.map((p) => p.id).sort());
  });

  it("chaque politique se joue dans le moteur sans erreur", () => {
    for (const p of PARTIS) {
      const e = etatPartie({ millesime, historique: { 2027: politiqueDuParti(p.id) }, anneeRevelee: 2027, anneeJouee: 2026 });
      expect(e.projection.annees.length).toBeGreaterThan(0);
    }
  });
});
