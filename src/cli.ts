import { readFileSync } from "node:fs";
import { chargerMillesime, jouerPartie, type Mesure, type Partie } from "./index";

const millesime = chargerMillesime(JSON.parse(readFileSync(new URL("../data/millesime-plf2027.json", import.meta.url), "utf8")));
const annees = millesime.annees.map((a) => a.annee);
const rampe = (v: number[]) => Object.fromEntries(annees.map((a, k) => [a, v[k] ?? 0]));
const pts = (x: number) => (x * 100).toFixed(1).padStart(6);

function afficher(titre: string, partie: Partie) {
  console.log(`\n${titre}`);
  console.log("année  vote     solde  objectif  dette  i−g  spread  notes  compte UE  croiss.  accept.");
  for (const { resultat: r, vote: v, jauges: j } of partie.annees) {
    console.log(
      `${r.annee}  ${v.issue.padEnd(7)} ${pts(r.soldePublic)} ${pts(r.soldeObjectif)}  ${pts(r.dette)} ${pts(r.ecartIG)} ${pts(r.spread)}   ${r.degradations}   ${pts(j.europe.compteControle)}${j.europe.avertissement ? "!" : " "}  ${pts(r.croissanceReelle)}  ${j.acceptabilite.indice.toFixed(0).padStart(5)}`,
    );
  }
  const f = partie.fin;
  console.log(f.type === "terme" ? "→ Fin du mandat atteinte." : `→ GAME OVER en ${f.annee} : ${f.motif}.`);
}

afficher("Ne rien faire (trajectoire à politique inchangée)", jouerPartie({ millesime }));

const progressif: Mesure[] = [
  { levier: "sante_ondam", montants: rampe([4, 10, 16, 20, 24]) },
  { levier: "retraites", montants: rampe([2, 8, 14, 18, 20]) },
  { levier: "niches", montants: rampe([4, 10, 16, 20, 22]) },
  { levier: "collectivites", montants: rampe([2, 6, 10, 12, 14]) },
  { levier: "impot_societes", montants: rampe([2, 4, 6, 6, 6]) },
  { levier: "patrimoine", montants: rampe([2, 4, 6, 8, 8]) },
];
afficher("Plan progressif (94 Md€ en 2031)", jouerPartie({ millesime, mesures: progressif }));

const choc: Mesure[] = [{ levier: "tva", montants: rampe([0, 40, 40, 40, 40]) }, { levier: "retraites", montants: rampe([0, 30, 30, 30, 30]) }];
afficher("Choc brutal en 2028 (TVA +40 Md€, retraites −30 Md€), amendements acceptés", jouerPartie({ millesime, mesures: choc }));
afficher("Le même choc passé au 49.3", jouerPartie({ millesime, mesures: choc, decisions: { 2028: "forcer" } }));
