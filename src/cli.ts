import { readFileSync } from "node:fs";
import { chargerMillesime, simuler, type Mesure, type ResultatAnnee } from "./index";

const millesime = chargerMillesime(JSON.parse(readFileSync(new URL("../data/millesime-plf2027.json", import.meta.url), "utf8")));

const pts = (x: number) => (x * 100).toFixed(2).padStart(7);
function afficher(titre: string, r: ResultatAnnee[]) {
  console.log(`\n${titre}`);
  console.log("année  solde  dette  intérêts  i−g  sp stab.  brut  net  écart PIB");
  for (const a of r) {
    console.log(`${a.annee} ${pts(a.soldePublic)} ${pts(a.dette)} ${pts(a.chargeInterets)} ${pts(a.ecartIG)} ${pts(a.soldePrimaireStabilisant)} ${pts(a.effetBrut)} ${pts(a.effetNet)} ${pts(a.ecartPib)}`);
  }
}

afficher("Référence (aucune mesure)", simuler({ millesime }));

const economies: Mesure[] = [{ levier: "sante_ondam", montants: { 2027: 10, 2028: 10, 2029: 10, 2030: 10, 2031: 10 } }];
afficher("10 Md€ d'économies permanentes sur l'ONDAM dès 2027", simuler({ millesime, mesures: economies }));

afficher("Choc de taux +1 point en 2027", simuler({ millesime, chocs: [{ annee: 2027, tauxMarchePts: 1 }] }));
