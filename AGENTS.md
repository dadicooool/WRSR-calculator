# WRSR Calculator — mémoire de travail

## Vue d'ensemble

- Outil web statique pour planifier le commerce et les chaînes de production de
  **Workers & Resources: Soviet Republic**.
- Stack : React 18 + Vite 5 + TypeScript strict, aucun backend.
- Dépôt : <https://github.com/dadicooool/WRSR-calculator>
- Site : <https://dadicooool.github.io/WRSR-calculator/>
- Branche `main` → GitHub Actions `.github/workflows/deploy.yml` → GitHub Pages.
- Base Vite : `/WRSR-calculator/`. Ne pas ajouter de routeur : navigation par onglets
  pour éviter les 404 au rafraîchissement.

## État actuel (2026-12-02)

- MVP fonctionnel et déployé : prix, exportation, scénarios, paramètres.
- 4 onglets seulement, dans cet ordre : Exportation, Prix, Scénarios, Paramètres.
  Exportation est l'onglet principal, ouvert par défaut au chargement. L'éditeur de
  données (validation, prix, bâtiments, réinitialisation) est une section de
  l'onglet Paramètres, pas un onglet séparé.
- Interface bilingue FR/EN, devise ₽/$ séparée, sauvegarde `localStorage`.
- Onglet Exportation (id `transform`) : **classement des produits par rentabilité**
  au-dessus du calculateur, plus **schéma de chaîne de production** (`engine/chain.ts`,
  `components/ProductRanking.tsx`, `components/ChainDiagram.tsx`).
  - Tri par défaut : marge de la chaîne complète ÷ nombre total de bâtiments,
    projetée sur un mois de 30 jours (`DAYS_PER_MONTH` dans `engine/chain.ts`).
  - Les 8 matières premières d'extraction sont exclues de la liste et servent de
    points d'importation. Coûts répartis au prorata des revenus pour les bâtiments
    multi-sorties ; producteur retenu = meilleure marge, intermédiaires au coût
    unitaire le plus bas, producteur final changeable dans le schéma.
  - Produits sans prix (`concrete`, `asphalt`, `uf6`, `nuclear_fuel`) et chaîne
    incomplète (`meat`) marqués « Incomplet », marge « — ».
  - Switch « Tous les bâtiments » / « Bâtiments de départ », actif sur « Bâtiments
    de départ » par défaut : la chaîne est recalculée avec les 17 bâtiments de
    `engine/startBuildings.ts` et les étapes verrouillées deviennent des imports
    (sans avertissement), d'où 15 produits au lieu de 30.
  - Sélection multiple : plusieurs produits peuvent être cochés, chaque chaîne
    s'affiche dans une carte empilée, avec une bande de comparaison (marge/mois,
    bâtiments, étapes, imports) pour choisir selon la complexité.
- 51 icônes de ressources découpées et renommées dans `public/icons/` :
  un PNG transparent de 256×256 par ressource commercialisable, nommé avec l'`id`
  de `src/data/resources.json` (ex. `steel.png`, `uranium_oxide.png`).
- Les 4 ressources non commercialisables n'ont pas d'icône : `concrete`, `asphalt`,
  `uf6`, `nuclear_fuel`. `ResourceBadge` retombe alors sur des initiales colorées.
- Les icônes sont branchées dans `ResourceBadge` via
  `${import.meta.env.BASE_URL}icons/<id>.png`, donc compatibles avec la base Vite.
- Logo du site : `public/site-logo.webp`, affiché dans l'en-tête et utilisé comme
  favicon (`%BASE_URL%site-logo.webp` dans `index.html`).
- L'icône supplémentaire `icon-19` des planches d'origine a été supprimée par
  l'utilisateur : doublon.
- Ne pas relancer `npm run icons` sans précaution : le script régénère les 52 fichiers
  `icon-NN.png` à côté des icônes déjà renommées. Il ne supprime que les `icon-*.png`,
  mais recrée des doublons numérotés.

## Règles métier à ne pas casser

- Les prix du CSV source sont des **prix de vente**.
- **Prix d'achat = prix de vente × multiplicateur**, 1,10 par défaut, configurable.
- Roubles et dollars sont **séparés** : aucune conversion de change.
- Marge = revenus des productions − coût des matériaux uniquement.
- Employés, électricité et eau sont affichés à titre informatif, non déduits.
- Prix négatifs (déchets) : appliquer la formule mathématiquement et afficher un
  avertissement.
- Les intrants d'une transformation peuvent être valorisés au prix d'achat ou au prix
  de vente (coût d'opportunité) ; les revenus utilisent toujours le prix de vente.

## Architecture

```text
src/
  App.tsx                 onglets, localStorage, overrides, scénario
  i18n.ts                 traductions FR/EN typées
  index.css               styles globaux
  engine/
    types.ts              Resource, Building, Meta, Overrides…
    prices.ts             prix vente/achat, formats FR/EN
    trade.ts              calcul de transformation
    chain.ts              classement produits + chaîne complète (imports → exports)
    startBuildings.ts     bâtiments débloqués au début (liste de jeu à maintenir)
    scenario.ts           lignes import/export/transformation, totaux
    share.ts              encodage/décodage des scénarios dans l'URL
  components/
    PriceTable.tsx
    TransformCalculator.tsx
    ProductRanking.tsx     liste triable + sélection du produit
    ChainDiagram.tsx       schéma en couches (cartes + flèches SVG)
    ScenarioPanel.tsx
    DataPanel.tsx
    SettingsPanel.tsx
    ResourceBadge.tsx
    NumberInput.tsx
  data/
    resources.json        généré
    buildings.json        généré
    meta.json             généré + rapport de validation
scripts/
  build-data.mjs          CSV + bâtiments → JSON normalisés
  slice-icons.py          découpe des planches, détourage, 256×256
data/
  source/                 fichiers d'origine
  icons/                  preview, manifeste, README de découpage
public/icons/             icônes finales nommées par id de ressource
```

## Commandes utiles

Le Node local n'est pas toujours dans le `PATH` :

```bash
export PATH=/home/dadicool/.local/share/node/bin:$PATH
```

```bash
npm install
npm run data      # régénère src/data/*.json
npm run dev       # serveur local
npm test          # Vitest (engine/chain.ts + smoke test composants)
npm run build     # tsc --noEmit + vite build
npm run preview
npm run icons     # Python 3 + Pillow + numpy ; voir avertissement ci-dessus
```

Déploiement : commit sur `main` puis `git push`. Vérifier avec :

```bash
gh run list --limit 3
gh run watch <run-id> --exit-status
curl -I https://dadicooool.github.io/WRSR-calculator/
```

## Données et pièges connus

- `data/source/prix_ressources.csv` : UTF-8 avec BOM, séparateur `;`.
- 55 ressources dans l'app : 51 avec prix + 4 sans prix (`concrete`, `asphalt`, `uf6`,
  `nuclear_fuel`).
- 43 bâtiments, 45 champs `null` éditables dans l'onglet Données.
- Ratio de l'aciérie signalé comme suspect : 357 t charbon + 200 t fer → 43 t acier.
- Les planches d'icônes suivaient l'ordre du CSV (51 ressources), avec une icône
  supplémentaire en position 19, supprimée comme doublon.
- Correspondance importante lors du renommage : `icon-29` = fer, `icon-35` = minerai
  de fer, `icon-31` = gravier, `icon-39` = oxyde d'uranium.

## Reste à faire / prochaines étapes

1. Ajouter des tests unitaires sur `engine/trade.ts`, `scenario.ts` et `share.ts`
   (`tests/` contient déjà `chain.test.ts` et `components.test.tsx`).
2. Vérifier/corriger les données manquantes et le ratio de l'aciérie.
3. Envisager une valorisation des intrants au coût de production (v2) en plus des
   modes achat/vente actuels.
4. Créer éventuellement des visuels pour les 4 ressources sans icône (`concrete`,
   `asphalt`, `uf6`, `nuclear_fuel`) afin de supprimer le fallback initiales.

## Conventions

- Toute nouvelle chaîne UI doit être ajoutée en FR **et** EN dans `src/i18n.ts`.
- Clés `localStorage` : `wrsr:lang`, `wrsr:currency`, `wrsr:buyMultiplier`,
  `wrsr:scenario`, `wrsr:overrides`.
- Conserver le style sombre, les onglets et le fonctionnement 100 % statique.
- `npm run build` doit passer avant tout commit.
