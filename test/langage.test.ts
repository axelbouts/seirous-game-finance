import { describe, expect, it } from "vitest";
import { consigneTraduction, REGLAGES, validerTraduction } from "../src";

describe("mesures en langage naturel", () => {
  it("la consigne contient tout le catalogue, les positions actuelles et le texte du joueur", () => {
    const c = consigneTraduction("Relever la TVA d'un point", 2028, { tva: 20.5 });
    for (const r of REGLAGES) expect(c).toContain(`"levier":"${r.levier}"`);
    expect(c).toContain(`"actuel":20.5`);
    expect(c).toContain("Relever la TVA d'un point");
    expect(c).toContain("budget 2028");
  });

  it("le texte du joueur est tronqué à 2 000 caractères", () => {
    expect(consigneTraduction("x".repeat(5000), 2027, {}).length).toBeLessThan(REGLAGES.length * 600 + 4500);
  });

  it("garde une traduction valide", () => {
    const t = validerTraduction({ changements: [{ levier: "tva", valeur: 21, pourquoi: "un point" }], limites: "", hors_catalogue: null });
    expect(t.changements).toEqual([{ levier: "tva", valeur: 21, pourquoi: "un point" }]);
    expect(t.ecartes).toEqual([]);
    expect(t.horsCatalogue).toBeNull();
  });

  it("borne, arrondit au pas et écarte les leviers inconnus", () => {
    const t = validerTraduction({
      changements: [
        { levier: "tva", valeur: 40 },
        { levier: "csg_cotisations", valeur: 9.73 },
        { levier: "impot_sur_la_lune", valeur: 3 },
        { levier: "niches", valeur: "beaucoup" },
      ],
    });
    expect(t.changements.find((c) => c.levier === "tva")!.valeur).toBe(25);
    expect(t.changements.find((c) => c.levier === "csg_cotisations")!.valeur).toBe(9.7);
    expect(t.changements).toHaveLength(2);
    expect(t.ecartes).toHaveLength(3);
  });

  it("une réponse sans changement signale une mesure hors catalogue", () => {
    const t = validerTraduction({ changements: [], hors_catalogue: "Aucun réglage ne porte sur la dette des hôpitaux." });
    expect(t.changements).toEqual([]);
    expect(t.horsCatalogue).toMatch(/hôpitaux/);
  });

  it("résiste à une réponse mal formée", () => {
    expect(validerTraduction(null)).toEqual({ changements: [], limites: "", horsCatalogue: null, ecartes: [] });
    expect(validerTraduction({ changements: "tva" }).changements).toEqual([]);
  });
});
