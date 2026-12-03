# Plan de travail — WRSR Calculator

## Objectif

Recentrer l'outil sur trois gestes concrets :

1. **Trouver** une ou plusieurs chaînes de production rentables.
2. **Planifier une ville** à partir de productions cibles (bâtiments, employés,
   eau, électricité, chaleur, logements, services).
3. **Mettre à jour les prix** à la main ou depuis une sauvegarde du jeu.

La « Valorisation des intrants » (achat/vente au choix pour les intrants) est
supprimée : elle n'apportait pas de décision concrète.

## Décisions actées

- Onglets cibles : **Chaînes**, **Ville**, **Prix**, **Réglages**.
- `Exportation` devient **Chaînes** (même contenu, nom plus clair).
- `Scénarios` est remplacé par **Ville**.
- Entrée de la planification ville : **production cible** en t/jour par produit,
  avec l'option « 1 bâtiment final ».
- Les prix sont **explicites** : `sellRub`, `sellUsd`, `buyRub`, `buyUsd`.
  Le multiplicateur d'achat global disparaît des calculs.
- Les données de ville (logements, centrales, eau, services) sont pour l'instant
  des **estimations manuelles éditables**, clairement signalées comme telles.
- L'import de sauvegarde lit un `stats.ini` réel (format analysé ci-dessous).

## Architecture cible

### Moteurs

- `src/engine/prices.ts`
  - `sellPrice(resource, currency)` → `sellRub` / `sellUsd`.
  - `buyPrice(resource, currency)` → `buyRub` / `buyUsd` (repli sur le prix de
    vente si l'achat manque).
  - Suppression de `PriceMode`, `priceFor` et du multiplicateur.
- `src/engine/chain.ts`
  - Chaîne mono-produit existante, sans `priceMode` ni `buyMultiplier`.
  - Sert au classement et au calculateur par bâtiment.
- `src/engine/city.ts` (nouveau)
  - Agrégation **multi-chaînes** par bâtiment pour éviter de compter deux fois
    les étages amont partagés.
  - Point fixe : consommation → producteur amont → capacité → consommation…
  - Comptes **fractionnaires requis** + **bâtiments entiers installés** (plafond)
    avec taux d'utilisation.
  - Bilan matière : produit, consommé, net, importé/exporté, coûts/revenus.
  - Besoins physiques : employés, électricité, eau, chaleur, égouts, déchets.
- `src/engine/cityNeeds.ts` (nouveau)
  - Population déduite des employés (taux d'emploi réglable) ou population
    imposée.
  - Logements, nourriture, viande, vêtements, eau, électricité, chaleur, égouts,
    déchets.
  - Services : école, maternelle, hôpital, commerce, culture, sport, police,
    pompiers.
  - Utilités : centrale, pompage/traitement d'eau, chaufferie, station d'épuration,
    traitement des déchets.
- `src/engine/saveImport.ts` (nouveau)
  - Parse le dernier `$STAT_RECORD` d'un `stats.ini`.
  - Lit `$DATE_DAY`, `$DATE_YEAR`, `$Economy_PurchaseCostRUB/USD` (achat) et
    `$Economy_SellCostRUB/USD` (vente).
  - Mappe les clés internes du jeu vers les ids de l'app.
  - Produit des `ResourceOverride` + un rapport (date, prix trouvés, non mappés).

### Données

- `src/data/resources.json` : prix vente + achat explicites (déjà présents).
- `src/data/buildings.json` : bâtiments de production (existant).
- `src/data/city.json` (nouveau) : estimations manuelles
  - `assumptions` : taux d'emploi, besoins par citoyen/jour.
  - `buildings` : logements, centrales, eau, chaleur, égouts, déchets, services.
  - `services` : besoin → bâtiment → capacité par citoyen.
  - Chaque entrée porte `confidence: "estimate"` et une note.
- `data/source/save/` : sauvegarde de test, **non versionnée** (`.gitignore`).

### Interface

- `Chaînes` : classement + diagrammes + calculateur ; bouton « Ajouter à la
  ville » sur une chaîne.
- `Ville` :
  - cibles de production (produit, producteur, t/jour ou nombre de bâtiments) ;
  - plan agrégé : bâtiments requis/installés, utilisation, bilan matière ;
  - besoins ville : employés, population, logements, nourriture, eau, énergie,
    chaleur, égouts, déchets, services ;
  - alertes de données manquantes / estimations.
- `Prix` : table des prix + éditeur manuel vente/achat ₽/$ + import `stats.ini`
  avec aperçu avant application.
- `Réglages` : langue, devise, données, réinitialisation.

## Format de sauvegarde analysé

Exemple (`stats.ini`, dernier enregistrement) :

```ini
$STAT_RECORD 492
$DATE_DAY 25
$DATE_YEAR 1980
$Economy_PurchaseCostRUB
-------------
   steel 318.928253 1.050000
$Economy_SellCostRUB
-------------
   steel 288.554138 0.950000
```

- Le **premier nombre** est le prix final (le second est un multiplicateur déjà
  appliqué).
- Les sections `RUB` et `USD` donnent respectivement les prix en roubles et en
  dollars.
- `$Economy_PurchaseCost*` → prix d'achat, `$Economy_SellCost*` → prix de vente.
- On utilise le **dernier** enregistrement (état courant de la partie).

Mapping principal des clés du jeu :

| Jeu | App | Jeu | App |
| --- | --- | --- | --- |
| steel | steel | coal | coal |
| aluminium | aluminium | rawcoal | coal_ore |
| eletronics | electronics | iron | iron |
| ecomponents | electro_components | rawiron | iron_ore |
| mcomponents | mechanical_components | bauxite | bauxite |
| prefabpanels | prefab_panels | rawbauxite | raw_bauxite |
| bricks | bricks | uranium | uranium_ore |
| wood | wood | yellowcake | uranium_oxide |
| boards | boards | uf6 | uf6 |
| gravel | gravel | nuclearfuel | nuclear_fuel |
| rawgravel | quarried_stone | fuel | fuel |
| plants | crops | kerosene | kerosene |
| oil | oil | udmh | udmh |
| chemicals | chemicals | n2o4 | nto |
| bitumen | bitumen | lox | liquid_oxygen |
| cement | cement | alumina | aluminium_oxide |
| concrete | concrete | fabric | fabric |
| asphalt | asphalt | alcohol | alcohol |
| plastics | plastics | food | food |
| explosives | explosives | meat | meat |
| fertiliser | fertilizer | livestock | livestock |
| fertiliser_liquid | liquid_fertilizer | clothes | clothes |
| water | water | waste_* | déchets correspondants |

Les clés `vehicles`, `trains`, `heat`, `eletric`, `usagewater` sont hors modèle
matière pour l'instant (l'électricité et la chaleur seront traitées par le
modèle ville).

## Phases

### Phase 1 — Prix explicites et suppression de la valorisation

- [x] Plan enregistré.
- [x] `types.ts` : supprimer `PriceMode`, étendre `ResourceOverride`
      (`buyRub`, `buyUsd`).
- [x] `prices.ts` : `buyPrice` explicite, suppression de `priceFor`.
- [x] `chain.ts`, `trade.ts`, `scenario.ts` : retirer `priceMode` et
      `buyMultiplier`.
- [x] `share.ts` : accepter les anciens scénarios en ignorant `priceMode`.
- [x] Composants : retirer le menu « Valorisation des intrants » et les props
      associées.
- [x] `i18n.ts` : supprimer les clés de valorisation, renommer les onglets.
- [x] Tests : adapter `chain.test.ts`, `components.test.tsx`.

### Phase 2 — Import de sauvegarde

- [x] `saveImport.ts` : parseur + mapping + rapport.
- [x] Tests unitaires sur un `stats.ini` synthétique et sur la sauvegarde réelle.
- [x] UI Prix : bouton d'import, aperçu date/nombre de prix, application aux
      overrides.
- [x] `.gitignore` : exclure `data/source/save/`.

### Phase 3 — Moteur ville multi-chaînes

- [x] `city.ts` : agrégation, point fixe, arrondi entier + utilisation.
- [x] `cityNeeds.ts` : population, logements, besoins, services, utilités.
- [x] `src/data/city.json` : estimations manuelles documentées.
- [x] Tests : pas de double comptage d'un amont partagé, besoins cohérents,
      import/export et marge.

### Phase 4 — Interface Ville

- [x] Remplacer `ScenarioPanel` par `CityPanel`.
- [x] Ajouter une cible depuis `ProductRanking` (« Ajouter à la ville »).
- [x] Tableau des bâtiments requis/installés + utilisation.
- [x] Bilan matière + besoins physiques.
- [x] Liste complète des besoins ville + services.
- [x] Persistance locale + import/export JSON du plan de ville.
- [x] i18n FR/EN.

### Phase 5 — Finitions

- [x] `npm run build`, `npm test`.
- [x] README mis à jour.
- [ ] Vérification mobile / tableaux larges.
- [x] Vérifier que les anciens scénarios restent lisibles.

## Hypothèses ville (à ajuster)

Estimations de départ, toutes éditables et marquées `estimate` :

- Taux d'emploi : 50 % de la population travaille.
- Nourriture : 0,5 kg / citoyen / jour ; viande : 0,2 kg ; vêtements : 0,02 kg ;
  alcool : 0,05 kg ; électronique : 2 g.
- Eau : 0,3 m³ / citoyen / jour ; eaux usées : 80 % de l'eau consommée.
- Électricité : 0,01 MWh / citoyen / jour ; chaleur : 0,01 MWh.
- Déchets : 1,5 kg / citoyen / jour.
- Logement : 120 habitants par barre d'immeubles.
- Services : école 1 / 750 habitants, maternelle 1 / 1 200, hôpital 1 / 5 000,
  commerce 1 / 400, culture 1 / 1 500, sport 1 / 1 200, police et pompiers
  1 / 2 500.
- Utilités : centrale 1 200 MWh/jour, pompage 1 500 m³/jour, chaufferie
  600 MWh/jour, épuration 1 500 m³/jour, déchets 25 t/jour.


## Questions ouvertes (non bloquantes)

- Fournir plus tard les `buildings_types/*.ini` de la version du jeu pour
  remplacer les estimations ville par les valeurs réelles.
- Confirmer les consommations par citoyen ci-dessus en jeu.
- Décider si la chaleur est modélisée comme un réseau séparé ou comme un besoin
  agrégé (MVP : besoin agrégé).

## Commandes

```bash
npm run data   # régénère src/data depuis data/source
npm test       # tests unitaires
npm run build  # vérification TypeScript + build Vite
```
