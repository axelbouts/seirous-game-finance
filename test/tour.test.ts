import { describe, expect, it } from "vitest";
import { etatPartie, jouerPartie, mesuresDepuisHistorique, mesuresDepuisReglages, reglagesParAnnee, tirerAleas } from "../src";
import { annees, millesime } from "./outils";

describe("historique des réglages", () => {
  it("une année absente reprend les réglages de la précédente", () => {
    const r = reglagesParAnnee({ 2027: { tva: 21 }, 2029: { tva: 22 } }, annees);
    expect([r[2027]!.tva, r[2028]!.tva, r[2029]!.tva, r[2031]!.tva]).toEqual([21, 21, 22, 22]);
    expect(r[2027]!.impot_societes).toBe(25);
  });

  it("des réglages constants équivalent à des réglages appliqués dès 2027", () => {
    const reglages = { tva: 21, retraites: 1, sante_ondam: 2.5 };
    expect(mesuresDepuisHistorique({ 2027: reglages }, annees)).toEqual(mesuresDepuisReglages(reglages, annees, "immediate"));
  });

  it("un taux s'applique l'année où il est choisi ; un rythme se cumule", () => {
    const [retraites, tva] = mesuresDepuisHistorique({ 2027: { tva: 21, retraites: 1 }, 2028: { tva: 20, retraites: 0 } }, annees).sort((a, b) => a.levier.localeCompare(b.levier));
    expect(tva!.montants[2027]).toBeCloseTo(7, 9);
    expect(tva!.montants[2028]).toBe(0);
    // Une année de sous-indexation reste acquise : 2,8 Md€ chaque année ensuite.
    expect(retraites!.montants[2027]).toBeCloseTo(2.8, 9);
    expect(retraites!.montants[2031]).toBeCloseTo(2.8, 9);
  });
});

describe("état d'une partie au tour par tour", () => {
  const historique = { 2027: { sante_ondam: 1.5, retraites: 1, niches: 25, csg_cotisations: 9.7 } };

  it("avant le premier vote : aucune année jouée, une projection complète", () => {
    const e = etatPartie({ millesime, historique, anneeRevelee: 2027, anneeJouee: 2026 });
    expect(e.joues).toHaveLength(0);
    expect(e.fin).toBeNull();
    expect(e.projection.annees.length).toBeGreaterThan(0);
  });

  it("les aléas futurs restent cachés", () => {
    const graine = 123;
    const e = etatPartie({ millesime, historique, graine, anneeRevelee: 2028, anneeJouee: 2027 });
    expect(e.tirage).toEqual(tirerAleas(graine, annees));
    expect(e.evenements.every((ev) => ev.annee <= 2028)).toBe(true);
  });

  it("une rupture projetée n'est pas une fin de partie tant que l'année n'est pas jouée", () => {
    const passif = etatPartie({ millesime, historique: {}, anneeRevelee: 2028, anneeJouee: 2028 });
    expect(passif.projection.fin.type).toBe("rupture");
    expect(passif.fin).toBeNull();
    const fini = etatPartie({ millesime, historique: {}, anneeRevelee: 2029, anneeJouee: 2029 });
    expect(fini.fin).toMatchObject({ annee: 2029 });
  });

  it("jouer toutes les années revient à jouer la partie d'un bloc", () => {
    const e = etatPartie({ millesime, historique, anneeRevelee: 2031, anneeJouee: 2031 });
    const bloc = jouerPartie({ millesime, mesures: mesuresDepuisHistorique(historique, annees) });
    expect(e.joues).toEqual(bloc.annees);
  });

  it("un joueur qui réagit à une récession peut faire mieux qu'un plan figé", () => {
    // Une récession isolée en 2028, rien d'autre en 2028-2029.
    const graine = [...Array(20000).keys()].find((g) => {
      const t = tirerAleas(g, annees).filter((ev) => ev.annee <= 2029);
      return t.length === 1 && t[0]!.annee === 2028 && t[0]!.alea.id === "recession";
    })!;
    const fige = etatPartie({ millesime, historique, graine, anneeRevelee: 2031, anneeJouee: 2031 });
    const reactif = etatPartie({
      millesime,
      historique: { ...historique, 2029: { ...historique[2027], sante_ondam: 1.2, retraites: 1.5, niches: 35 } },
      graine,
      anneeRevelee: 2031,
      anneeJouee: 2031,
    });
    // Le resserrement fait d'abord monter le ratio (effet dénominateur) mais améliore le solde et le compte européen.
    const en2029 = (e: typeof fige) => e.joues.find((a) => a.resultat.annee === 2029)!;
    expect(en2029(reactif).resultat.soldePublic).toBeGreaterThan(en2029(fige).resultat.soldePublic);
    expect(en2029(reactif).jauges.europe.compteControle).toBeLessThan(en2029(fige).jauges.europe.compteControle);
  });
});
