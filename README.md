# Budget de la Nation — moteur de simulation

Moteur macro-budgétaire du serious game mobile « Budget de la Nation ».
Spécification : [doc Claude Docs](https://claude.ai/artifact/NJmCPJPvUJzJDE4Cfs1WtN).

## Ce que fait le moteur

Boucle annuelle sur 5 ans (2027-2031), en TypeScript pur et déterministe :

mesures du joueur → activité (multiplicateurs) → solde (dont conjoncturel) → dette → note et prime de risque → taux apparent → charge d'intérêts

- 13 leviers de niveau 1, rattachés à un canal (dépense, ménages, entreprises), avec part de population touchée et visibilité.
- Dette : `d_t = d_{t-1}·(1+i)/(1+g) − sp + sf`, avec (i − g) et solde primaire stabilisant.
- Effet brut (ex ante) vs effet net (après second tour).
- Chocs de taux et de croissance (permanents).

### Deux trajectoires de référence

- **Tendancielle (référence du jeu)** : au-delà de 2027, solde primaire figé ; les intérêts font le reste. C'est au joueur de trouver l'effort.
- **Objectifs du Gouvernement** (−1 pt de déficit par an jusqu'à 3 % en 2029) : ancre des marchés et des agences de notation.

### Les 4 jauges (`src/jauges.ts`)

| Jauge | Rupture (game over) |
|---|---|
| Soutenabilité | spread OAT-Bund > 2 pts, ou 2 dégradations (une par tranche de 3 pts de dette au-dessus de la trajectoire annoncée) |
| Europe | procédure de déficit excessif : ajustement minimal 0,5 pt/an du solde corrigé ; manque cumulé > 0,6 pt deux années de suite (avertissement la 1re) |
| Économie | deux années de récession consécutives |
| Acceptabilité | indice < 20 (censure) ; chaque nouvelle mesure coûte selon son montant, sa visibilité et la population touchée |

### Vote du budget (`src/vote.ts`)

Chaque année, le Parlement adopte si l'indice d'acceptabilité reste ≥ 32 après le vote ; sinon il amende en retirant d'abord les mesures les plus impopulaires (à revoter l'année suivante). Sous 32, il rejette tout (loi spéciale). Le joueur peut passer en force (49.3) : tout passe, contre 6 points de plus, et la censure tombe sous 20.

Équilibrage figé par les tests : ne rien faire → sanction européenne ; plan progressif d'environ 110 Md€ en 2031 → adopté chaque année, fin du mandat ; choc de 70 Md€ → amendé, ou censure s'il est passé au 49.3.

### Réglages en unités de politique publique (`src/reglages.ts`)

Deux niveaux de zoom : 13 réglages principaux (un par levier) et 29 sous-leviers ciblés (abattement des retraités, quotient familial, taux réduits de TVA, CIR, âge légal, franchises médicales, durée d'indemnisation chômage…), soit 42 réglages. Les sous-leviers d'un même levier s'additionnent avant le moteur. Certains montent en charge sur plusieurs années (`delai`). Chaque réglage porte un `statut` : « ordre de grandeur v0 », « estimation à sourcer » ou « très incertain ».

**Plages libres et zone documentée.** Chaque réglage a une plage large (âge légal 60-70 ans, TVA 10-30 %, IS 0-50 %, suppression totale de dispositifs…) pour laisser place aux propositions des partis et aux mesures disruptives. La zone documentée correspond aux chiffrages publiés : dedans, le rendement est linéaire ; au-delà, une recette ne rapporte que la moitié par unité supplémentaire (`ATTENUATION_HORS_ZONE`, hypothèse de prudence sur les comportements), une dépense reste linéaire. L'interface le signale.

Le joueur règle des paramètres concrets (taux de TVA, de CSG, d'IS, indexation des pensions, progression de l'ONDAM, effectifs publics…), convertis en Md€ par un rendement moyen par unité. Deux modes : **niveau** (un taux, effet identique chaque année) et **rythme** (une évolution annuelle, effet cumulatif). Rendements statiques : ordres de grandeur à faire valider.

### Aléas (`src/aleas.ts`)

7 événements tirés chaque année (récession, reprise, tension ou détente des taux, flambée de l'énergie, effort de défense, catastrophe climatique), probabilités calées sur 1995-2025. Tirage déterministe par graine : la même graine rejoue la même partie (mode classe, défi du jour).

### Tour par tour (`src/tour.ts`)

Chaque année : briefing (conjoncture, aléa de l'année, avis d'un Conseil budgétaire fictif tiré de la projection) → réglages → vote → bilan. L'état se rejoue entièrement à partir de l'historique des réglages, des décisions de vote et de la graine : une partie se sauvegarde ou se partage comme un simple objet. Les aléas futurs restent cachés.

Règles ajoutées pour que les aléas restent jouables : au plus une dégradation de note par an ; les agences ne sanctionnent pas la dette due aux chocs exogènes ; clause dérogatoire européenne les années de récession.

### Mesures en langage naturel (`src/langage.ts`)

Le joueur décrit une mesure (« supprimer l'abattement de 10 % des retraités »). Claude la **traduit** en positions des réglages existants, sans rien chiffrer lui-même ; le moteur calcule l'effet avec ses hypothèses publiées. La réponse est validée (leviers connus, bornes, pas) et l'effet prévisualisé avant application. Dans le prototype, cela passe par la capacité `sample` de l'artifact, sur le compte Claude du joueur.

### Conseil des partis (`src/partis.ts`)

Les mesures emblématiques des principaux groupes de l'Assemblée (LFI, PS, Écologistes, Renaissance, MoDem, LR, RN), tirées de documents publics de 2024-2025 et traduites en réglages, avec leur source, les approximations signalées et ce qui n'est pas représentable. Même format pour tous, 3 à 4 mesures chacun, ordre tiré au hasard par partie. Les partis ne s'expriment pas à la première personne. « Suivre cette politique » ajoute leurs mesures au budget du joueur sans effacer ses autres réglages. **Contenu non officiel, à vérifier et à mettre à jour avec les programmes pour 2027.**

## Données

`data/millesime-plf2027.json`, sourcé ligne à ligne :

- **Officiel** (PLF 2027, avis HCFP 2026-5) : croissance, déflateur, solde et dette 2025-2027, charge d'intérêts des APU 2026-2027, OAT 10 ans, stock-flux.
- **Objectif du Gouvernement** (RESF, tableaux 1 et 21) : croissance, déflateur, solde et dette 2028-2030.
- **Hypothèses** : 2031 (prolongation du RESF), OAT maintenue à 4,3 % après 2027.

Les rendements des réglages viennent, quand c'est indiqué « source officielle », du tome II des Voies et moyens (coût de chaque dépense fiscale), des évaluations préalables des articles du PLF 2027 et du RESF. Les autres restent des estimations à sourcer.

Contrôles de calage dans les tests : le stock-flux 2027 recalculé retrouve celui du HCFP (+0,5 pt), et la règle de refinancement retrouve le taux apparent 2027 implicite.

## Commandes

```bash
npm install
npm test          # dont le test de non-régression n° 1 (trajectoire officielle à ±0,1 pt)
npm run typecheck
npm run simuler   # parties types : passif, plan progressif, choc amendé, choc au 49.3
npm run proto     # prototype web autonome : dist/budget-de-la-nation.html
```

## Pas encore dans le moteur

Sous-leviers (niveaux 2-3), élasticités comportementales par levier, effets distributifs (OpenFisca), cartes de réformes, négociation au vote, sauvegarde des parties.
