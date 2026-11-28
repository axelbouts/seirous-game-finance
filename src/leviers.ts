import type { Levier, LevierId } from "./types";

/**
 * Les 13 leviers de niveau 1 (section 4 de la spécification).
 * `touches` et `visibilite` alimentent l'indice d'acceptabilité : hypothèses à publier et à faire valider.
 */
export const LEVIERS: readonly Levier[] = [
  { id: "impot_revenu", libelle: "Impôt sur le revenu", famille: "recettes", canal: "menages", touches: 0.45, visibilite: 0.9 },
  { id: "tva", libelle: "TVA", famille: "recettes", canal: "menages", touches: 1.0, visibilite: 0.7 },
  { id: "impot_societes", libelle: "Impôt sur les sociétés", famille: "recettes", canal: "entreprises", touches: 0.05, visibilite: 0.3 },
  { id: "csg_cotisations", libelle: "CSG et cotisations sociales", famille: "recettes", canal: "menages", touches: 0.9, visibilite: 0.6 },
  { id: "patrimoine", libelle: "Patrimoine", famille: "recettes", canal: "menages", touches: 0.3, visibilite: 0.7 },
  { id: "niches", libelle: "Niches fiscales et sociales", famille: "recettes", canal: "menages", touches: 0.4, visibilite: 0.5 },
  { id: "fiscalite_ecologique", libelle: "Fiscalité écologique", famille: "recettes", canal: "menages", touches: 0.9, visibilite: 0.9 },
  { id: "retraites", libelle: "Retraites", famille: "depenses", canal: "depense", touches: 0.3, visibilite: 1.0 },
  { id: "sante_ondam", libelle: "Santé (ONDAM)", famille: "depenses", canal: "depense", touches: 0.8, visibilite: 0.6 },
  { id: "masse_salariale", libelle: "Masse salariale publique", famille: "depenses", canal: "depense", touches: 0.18, visibilite: 0.8 },
  { id: "collectivites", libelle: "Collectivités locales", famille: "depenses", canal: "depense", touches: 0.6, visibilite: 0.3 },
  { id: "regalien", libelle: "Missions régaliennes", famille: "depenses", canal: "depense", touches: 0.5, visibilite: 0.4 },
  { id: "aides_transferts", libelle: "Aides et transferts", famille: "depenses", canal: "depense", touches: 0.25, visibilite: 0.6 },
];

const INDEX = new Map(LEVIERS.map((l) => [l.id, l]));

export function levier(id: LevierId): Levier {
  const l = INDEX.get(id);
  if (!l) throw new Error(`Levier inconnu : ${id}`);
  return l;
}
