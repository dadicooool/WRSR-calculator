# WRSR Calculator

Outil communautaire non officiel pour planifier le commerce et les chaînes de production dans
**Workers & Resources: Soviet Republic**.

Site statique React + Vite + TypeScript, hébergé sur GitHub Pages :
<https://dadicooool.github.io/WRSR-calculator/>

## Fonctionnalités

- **Prix** : table triable et filtrable des ressources, prix de vente et prix d'achat (110 % du
  prix de vente par défaut), fiches producteurs/consommateurs.
- **Transformation** : calcul de marge matière pour un bâtiment (quantité produite ou nombre de
  bâtiments), intrants valorisés au prix d'achat ou au prix de vente.
- **Scénarios** : combinaison de lignes de transformation, d'import et d'export ; totaux séparés
  en roubles et en dollars, sans conversion.
- **Données** : rapport de validation, édition des prix et des valeurs manquantes, sauvegarde
  locale, export/import JSON des scénarios et liens de partage.
- **FR / EN** : interface bilingue, devise par défaut configurable.

## Règles de calcul

- Les prix du fichier source sont des **prix de vente**.
- Le **prix d'achat** = prix de vente × multiplicateur (1,10 par défaut).
- Roubles et dollars sont **totalement séparés** : aucune conversion de change.
- La marge ne déduit que les **matériaux**. Employés, électricité et eau sont affichés à titre
  informatif.
- Les prix négatifs (déchets) suivent la même règle mathématique et déclenchent un avertissement.

## Données

Les données normalisées sont générées dans `src/data/` à partir des fichiers de `data/source/` :

```bash
npm run data
```

Sources communautaires (Bloxodes, wiki officiel Hooded Horse). Les valeurs restent des
estimations à vérifier en jeu ; l'outil n'est pas affilié aux développeurs.

## Icônes

Les planches `data/source/icones1.jpg` et `icones2.jpg` sont découpées en 52 PNG
transparents, numérotés dans `public/icons/`. Voir `data/icons/README.md` et la planche de
contrôle `data/icons/_preview.png` pour les identifier avant renommage.

```bash
npm run icons   # nécessite Python 3, Pillow et numpy
```

## Développement

```bash
npm install
npm run data
npm run dev      # serveur local
npm run build    # vérification TypeScript + build de production
npm run preview  # prévisualisation du build
```

Le déploiement est automatique sur `main` via `.github/workflows/deploy.yml`.

## Licence

Projet communautaire à but informatif. Les noms et données du jeu appartiennent à leurs
détenteurs respectifs.
