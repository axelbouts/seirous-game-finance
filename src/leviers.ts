import type { Levier, LevierId } from "./types";

/** Les 13 leviers de niveau 1 (section 4 de la spécification). */
export const LEVIERS: readonly Levier[] = [
  { id: "impot_revenu", libelle: "Impôt sur le revenu", famille: "recettes", canal: "menages" },
  { id: "tva", libelle: "TVA", famille: "recettes", canal: "menages" },
  { id: "impot_societes", libelle: "Impôt sur les sociétés", famille: "recettes", canal: "entreprises" },
  { id: "csg_cotisations", libelle: "CSG et cotisations sociales", famille: "recettes", canal: "menages" },
  { id: "patrimoine", libelle: "Patrimoine", famille: "recettes", canal: "menages" },
  { id: "niches", libelle: "Niches fiscales et sociales", famille: "recettes", canal: "menages" },
  { id: "fiscalite_ecologique", libelle: "Fiscalité écologique", famille: "recettes", canal: "menages" },
  { id: "retraites", libelle: "Retraites", famille: "depenses", canal: "depense" },
  { id: "sante_ondam", libelle: "Santé (ONDAM)", famille: "depenses", canal: "depense" },
  { id: "masse_salariale", libelle: "Masse salariale publique", famille: "depenses", canal: "depense" },
  { id: "collectivites", libelle: "Collectivités locales", famille: "depenses", canal: "depense" },
  { id: "regalien", libelle: "Missions régaliennes", famille: "depenses", canal: "depense" },
  { id: "aides_transferts", libelle: "Aides et transferts", famille: "depenses", canal: "depense" },
];

const INDEX = new Map(LEVIERS.map((l) => [l.id, l]));

export function levier(id: LevierId): Levier {
  const l = INDEX.get(id);
  if (!l) throw new Error(`Levier inconnu : ${id}`);
  return l;
}
