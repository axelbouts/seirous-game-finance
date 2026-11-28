import { describe, expect, it } from "vitest";
import { coutPolitique, jouerPartie, PARAMETRES_JAUGES_DEFAUT, type Mesure } from "../src";
import { millesime, permanent, rampe } from "./outils";

/**
 * Tests d'équilibrage : ils figent les intentions de game design.
 * Si le comité scientifique recale un paramètre, c'est ici qu'on voit si le jeu reste jouable.
 */
const PLAN_PROGRESSIF: Mesure[] = [
  { levier: "sante_ondam", montants: rampe([4, 10, 16, 20, 24]) },
  { levier: "retraites", montants: rampe([2, 8, 14, 18, 20]) },
  { levier: "niches", montants: rampe([4, 10, 16, 20, 22]) },
  { levier: "collectivites", montants: rampe([2, 6, 10, 12, 14]) },
  { levier: "impot_societes", montants: rampe([2, 4, 6, 6, 6]) },
  { levier: "patrimoine", montants: rampe([2, 4, 6, 8, 8]) },
];

describe("équilibrage", () => {
  it("ne rien faire mène au game over avant la fin du mandat", () => {
    const partie = jouerPartie({ millesime });
    expect(partie.fin.type).toBe("rupture");
  });

  it("un plan progressif et diversifié (~3 pts de PIB en 5 ans) permet d'aller au bout", () => {
    const partie = jouerPartie({ millesime, mesures: PLAN_PROGRESSIF });
    expect(partie.fin).toEqual({ type: "terme" });
    expect(partie.annees).toHaveLength(5);
  });

  const CHOC: Mesure[] = [
    { levier: "tva", montants: rampe([0, 40, 40, 40, 40]) },
    { levier: "retraites", montants: rampe([0, 30, 30, 30, 30]) },
  ];

  it("un choc brutal (70 Md€ d'un coup) est amendé par le Parlement", () => {
    const partie = jouerPartie({ millesime, mesures: CHOC });
    const vote2028 = partie.annees[1]!.vote;
    expect(vote2028.issue).toBe("amende");
    expect(vote2028.retire).toBeGreaterThan(10);
  });

  it("le même choc passé au 49.3 fait tomber le gouvernement", () => {
    const partie = jouerPartie({ millesime, mesures: CHOC, decisions: { 2028: "forcer" } });
    expect(partie.fin).toMatchObject({ type: "rupture", annee: 2028, jauge: "acceptabilite" });
  });

  it("la partie s'arrête l'année de la rupture", () => {
    const partie = jouerPartie({ millesime });
    if (partie.fin.type !== "rupture") throw new Error("rupture attendue");
    expect(partie.annees.at(-1)!.resultat.annee).toBe(partie.fin.annee);
  });
});

describe("jauges", () => {
  it("économie : deux années de récession consécutives = game over", () => {
    const partie = jouerPartie({ millesime, chocs: [{ annee: 2027, croissancePts: -3 }, { annee: 2028, croissancePts: -3 }] });
    expect(partie.fin).toMatchObject({ type: "rupture", annee: 2028 });
    expect(partie.annees[0]!.jauges.economie.rompue).toBe(false);
    expect(partie.annees[1]!.jauges.economie.rompue).toBe(true);
  });

  it("économie : la loi d'Okun fait monter le chômage quand le PIB baisse", () => {
    const [an1] = jouerPartie({ millesime, mesures: [{ levier: "masse_salariale", montants: permanent(20) }] }).annees;
    expect(an1!.jauges.economie.chomage).toBeGreaterThan(PARAMETRES_JAUGES_DEFAUT.chomageReference);
  });

  it("Europe : clause dérogatoire, aucun ajustement exigé une année de récession", () => {
    const partie = jouerPartie({ millesime, chocs: [{ annee: 2028, croissancePts: -3 }] });
    const [a27, a28] = partie.annees;
    expect(a28!.resultat.croissanceReelle).toBeLessThan(0);
    expect(a28!.jauges.europe.compteControle).toBe(a27!.jauges.europe.compteControle);
  });

  it("Europe : un avertissement précède toujours la sanction", () => {
    const partie = jouerPartie({ millesime });
    const europe = partie.annees.map((a) => a.jauges.europe);
    const k = europe.findIndex((e) => e.rompue);
    if (k >= 0) {
      expect(k).toBeGreaterThan(0);
      expect(europe[k - 1]!.avertissement).toBe(true);
    }
  });

  it("acceptabilité : une mesure visible et large coûte plus qu'une mesure ciblée et discrète", () => {
    const p = PARAMETRES_JAUGES_DEFAUT.acceptabilite;
    const tva = coutPolitique([{ levier: "tva", montants: { 2027: 10 } }], 2027, p);
    const is = coutPolitique([{ levier: "impot_societes", montants: { 2027: 10 } }], 2027, p);
    expect(tva).toBeGreaterThan(is);
    expect(is).toBeGreaterThan(0);
  });

  it("acceptabilité : seule la nouveauté coûte, une mesure reconduite est oubliée progressivement", () => {
    const p = PARAMETRES_JAUGES_DEFAUT.acceptabilite;
    const mesures: Mesure[] = [{ levier: "retraites", montants: permanent(10) }];
    expect(coutPolitique(mesures, 2027, p)).toBeGreaterThan(0);
    expect(coutPolitique(mesures, 2028, p)).toBe(0);
    const indices = jouerPartie({ millesime, mesures }).annees.map((a) => a.jauges.acceptabilite.indice);
    expect(indices[1]!).toBeGreaterThan(indices[0]!);
  });

  it("acceptabilité : un relâchement rapporte moins qu'un durcissement ne coûte (paramètre publié)", () => {
    const p = PARAMETRES_JAUGES_DEFAUT.acceptabilite;
    const durcir = coutPolitique([{ levier: "impot_revenu", montants: { 2027: 10 } }], 2027, p);
    const relacher = coutPolitique([{ levier: "impot_revenu", montants: { 2027: -10 } }], 2027, p);
    expect(-relacher).toBeCloseTo(durcir * p.gainRelachement, 12);
  });
});

describe("profil de fin de partie", () => {
  const { profil } = jouerPartie({ millesime, mesures: PLAN_PROGRESSIF });

  it("décompose l'effort entre recettes et dépenses", () => {
    expect(profil.effortDepenses).toBe(24 + 20 + 14);
    expect(profil.effortRecettes).toBe(22 + 6 + 8);
    expect(profil.partRecettes).toBeCloseTo(36 / 94, 12);
  });

  it("compare à la trajectoire annoncée", () => {
    expect(profil.ecartSoldeObjectif).toBeLessThan(0);
    expect(profil.croissanceCumulee).toBeGreaterThan(0);
  });

  it("pas de part recettes sans mesure", () => {
    expect(jouerPartie({ millesime }).profil.partRecettes).toBeNull();
  });
});
