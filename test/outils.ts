import { readFileSync } from "node:fs";
import { chargerMillesime, type MillesimeJson } from "../src";

export const json: MillesimeJson = JSON.parse(readFileSync(new URL("../data/millesime-plf2027.json", import.meta.url), "utf8"));
export const millesime = chargerMillesime(json);
export const annees = millesime.annees.map((a) => a.annee);
export const permanent = (montant: number) => Object.fromEntries(annees.map((a) => [a, montant]));
/** Profil de montée en charge, une valeur par année jouée. */
export const rampe = (valeurs: number[]) => Object.fromEntries(annees.map((a, k) => [a, valeurs[k] ?? 0]));
/** 0,1 point de PIB. */
export const POINT = 0.001;
