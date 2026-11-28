# Budget de la Nation — moteur de simulation

Moteur macro-budgétaire du serious game mobile « Budget de la Nation ».
Spécification : [doc Claude Docs](https://claude.ai/artifact/NJmCPJPvUJzJDE4Cfs1WtN).

## Ce que fait le moteur (v0)

Boucle annuelle sur 5 ans (2027-2031), en TypeScript pur et déterministe :

mesures du joueur → activité (multiplicateurs) → solde (dont conjoncturel) → prime de risque → taux apparent → charge d'intérêts → dette

- 13 leviers de niveau 1, chacun rattaché à un canal (dépense, ménages, entreprises).
- Dette : `d_t = d_{t-1}·(1+i)/(1+g) − sp + sf`, avec affichage de (i − g) et du solde primaire stabilisant.
- Effet brut (ex ante) vs effet net (après second tour) par année.
- Chocs de taux et de croissance (permanents).
- Paramètres par défaut dans `src/parametres.ts` : hypothèses de travail à caler par le comité scientifique.

## Données

`data/millesime-plf2027.json`. **Attention : seuls quelques chiffres viennent de la spec** (solde 2026-2027, croissance 2027, dette 2026, PIB nominal).
Le reste est marqué `hypothèse` et doit être remplacé par les tableaux du PLF 2027 / RESF.
Les ajustements stock-flux sont calés automatiquement pour que le moteur retrouve la dette du millésime.

## Commandes

```bash
npm install
npm test          # dont le test de non-régression n° 1 (trajectoire de référence à ±0,1 pt)
npm run typecheck
npm run simuler   # trajectoires de référence, 10 Md€ d'économies, choc de taux
```

## Pas encore dans le moteur

Sous-leviers (niveaux 2-3), élasticités comportementales par levier, délais de montée en charge, effets distributifs (OpenFisca), cartes de réformes, jauges et game over, tirage d'aléas.
