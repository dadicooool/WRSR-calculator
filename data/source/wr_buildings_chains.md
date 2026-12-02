# Workers & Resources: Soviet Republic — Bâtiments et chaînes de production

Données pour un calculateur. Unités : t/jour, MWh/jour, m³/jour, employés à pleine capacité, efficacité 100 %. `?` = valeur non trouvée. Version machine-lisible : `wr_buildings.json`.

> **Fiabilité** : source principale = agrégateur communautaire (Bloxodes), recoupée avec le wiki officiel quand c'était possible. À valider en jeu avant de figer le calculateur (ex. l'aciérie : 357 t de charbon pour 43 t d'acier paraît atypique).

## 1. Bâtiments de production

### Agriculture

| Bâtiment | Employés | Intrants (t/j) | Production (t/j) | Élec. (MWh/j) | Eau (m³/j) |
|---|---|---|---|---|---|
| Ferme d'élevage (Livestock farm) | 50 | 20 crops | 10 livestock | 3 | 14.3 |
| Petit champ (0.36 ha) | 0 | — | 0.09 crops | 0 | 0 |
| Champ moyen (1.57 ha) | 0 | — | 0.274 crops | 0 | 0 |
| Grand champ (4.81 ha) | 0 | — | 0.822 crops | 0 | 0 |

### Alimentation et biens de consommation

| Bâtiment | Employés | Intrants (t/j) | Production (t/j) | Élec. (MWh/j) | Eau (m³/j) |
|---|---|---|---|---|---|
| Usine alimentaire | 170 | 42 crops | 20 food | 7.6 | 3.4 |
| Distillerie | 100 | 30 crops | 6 alcohol | 13 | 2 |
| Usine de tissu | 100 | 20 crops, 0.5 chemicals | 5 fabric | 0 | 0 |
| Usine de vêtements | 80 | 2.4 fabric | 1.2 clothes | ? | ? |
| Abattoir | 50 | ? livestock | ? meat | ? | ? |

### Matériaux de construction

| Bâtiment | Employés | Intrants (t/j) | Production (t/j) | Élec. (MWh/j) | Eau (m³/j) |
|---|---|---|---|---|---|
| Poste de bûcheronnage | 30 | — | 189 wood | 0 | 0 |
| Scierie | 20 | 180 wood | 140 boards | 0 | 0 |
| Carrière de gravier (40 employés) | 40 | — | 140 quarried_stone | 9.8 | ? |
| Carrière de gravier (100 employés) | 100 | — | 350 quarried_stone | 23 | 0 |
| Usine de traitement du gravier | 15 | 120 quarried_stone | 82 gravel | 24 | 0.3 |
| Petite usine de traitement du gravier | 5 | 40 quarried_stone | 27 gravel | 9.2 | 0.1 |
| Cimenterie | 30 | 22 coal, 210 gravel | 81 cement | 6.9 | 0.6 |
| Grande cimenterie | 40 | 28 coal, 240 gravel | 108 cement | 6.3 | 0.8 |
| Centrale à béton | 5 | 135 gravel, 30 cement | 175 concrete | 15 | 85.1 |
| Usine de panneaux préfabriqués | 65 | 33 cement, 65 gravel | 71 prefab_panels | 8 | 1.3 |
| Centrale d'asphalte | 5 | 20 bitumen, 125 gravel | 145 asphalt | 18 | 0.1 |
| Briqueterie | 75 | 33 coal | 51 bricks | 3 | 1.5 |
| Usine d'explosifs | 75 | 0.75 chemicals, 2.6 gravel | 1.2 explosives | ? | ? |

### Chimie et pétrole

| Bâtiment | Employés | Intrants (t/j) | Production (t/j) | Élec. (MWh/j) | Eau (m³/j) |
|---|---|---|---|---|---|
| Usine chimique | 60 | 0.72 gravel, 0.84 wood, 0.78 crops, 1.2 oil | 0.81 chemicals | 25 | 11.2 |
| Grande usine chimique | 700 | 8.4 gravel, 9.8 wood, 9.1 crops, 14 oil | 9.4 chemicals | 197 | 133 |
| Pompe à pétrole | ? | — | 7 oil | ? | ? |
| Raffinerie | 500 | 250 oil | 125 fuel, 75 bitumen | ? | ? |
| Usine de plastiques | ? | 27 oil, 2.97 chemicals | 6.6 plastics | ? | ? |

### Mines et métallurgie

| Bâtiment | Employés | Intrants (t/j) | Production (t/j) | Élec. (MWh/j) | Eau (m³/j) |
|---|---|---|---|---|---|
| Mine de charbon | 220 | — | 924 coal_ore | 9.2 | 4.4 |
| Usine de traitement du charbon | 15 | 210 coal_ore | 120 coal | 15 | 0 |
| Mine de fer | 250 | — | 1000 iron_ore | 11 | 5 |
| Usine de traitement du fer | 15 | 225 iron_ore | 105 iron | 17 | 0.3 |
| Aciérie | 500 | 200 iron, 357 coal | 43 steel | 48 | 10 |
| Usine de composants mécaniques | ? | 22 steel | 15 mechanical_components | ? | ? |
| Mine de bauxite | ? | — | ? raw_bauxite | ? | ? |
| Usine de traitement de la bauxite | 15 | 125 raw_bauxite | 75 bauxite | ? | ? |
| Usine d'alumine | 370 | 77 bauxite, 2.6 chemicals | 33 aluminium_oxide | ? | ? |
| Usine d'aluminium | 370 | 52 aluminium_oxide, 2.5 chemicals | 30 aluminium | ? | ? |
| Usine de composants électriques | 150 | 1.5 plastics, 1.5 steel, 1.2 chemicals | 3.75 electro_components | ? | ? |
| Atelier d'assemblage électronique | 150 | 1.5 electro_components, 2.25 plastics, 1.5 mechanical_components | 4.5 electronics | ? | ? |

### Nucléaire

| Bâtiment | Employés | Intrants (t/j) | Production (t/j) | Élec. (MWh/j) | Eau (m³/j) |
|---|---|---|---|---|---|
| Mine d'uranium | 100 | — | 75 uranium_ore | ? | ? |
| Usine de traitement de l'uranium | ? | 36 uranium_ore | 1.7 uranium_oxide | ? | ? |
| Usine de conversion de l'uranium | ? | 2 uranium_oxide, 0.21 chemicals | 0.96 uf6 | ? | ? |
| Fabrication de combustible nucléaire | ? | 0.4 uf6, 0.75 chemicals | 0.095 nuclear_fuel | ? | ? |

## 2. Chaînes de production (graphe des ressources)

```
Construction : pierre → [usine gravier] → gravier ─┬→ [cimenterie] (+charbon) → ciment ─┬→ béton (+gravier)
                                                  │                                    └→ panneaux préfab (+gravier)
                                                  ├→ asphalte (+bitume)
                                                  └→ explosifs (+chimie) / chimie
Charbon      : minerai de charbon → [traitement] → charbon → briques, ciment, acier, centrale
Acier        : minerai de fer → [traitement] → fer ─┐
               charbon ────────────────────────────┴→ [aciérie] → acier → composants mécaniques
Bois         : bois → [scierie] → planches ; bois → chimie
Pétrole      : pétrole → [raffinerie] → carburant + bitume ; pétrole → chimie / plastiques
Chimie       : gravier + bois + cultures + pétrole → [usine chimique] → produits chimiques
Plastiques   : pétrole + chimie → plastiques
Électronique : plastiques + acier + chimie → composants électriques ─┐
               plastiques + composants mécaniques ──────────────────┴→ [assemblage] → électronique
Alimentation : cultures → nourriture / alcool ; cultures → bétail → viande (abattoir)
Textile      : cultures + chimie → tissu → vêtements
Aluminium    : bauxite brute → bauxite → (+chimie) alumine → (+chimie) aluminium
Nucléaire    : minerai → oxyde → (+chimie) UF6 → (+chimie) combustible
```

## 3. Besoins pour 1 bâtiment final à pleine capacité

Nombre (fractionnaire) de bâtiments en amont, avec : carrière 100 empl., grands champs, pompe à pétrole, usine chimique standard. Les chiffres « ? » indiquent une donnée source manquante (ressource non propagée).

**Usine alimentaire** : Usine alimentaire ×1.00 · Grand champ ×51.09  
→ employés ≈ 170

**Distillerie** : Distillerie ×1.00 · Grand champ ×36.50  
→ employés ≈ 100

**Usine de vêtements** : Usine de vêtements ×1.00 · Usine de tissu ×0.48 · Grand champ ×11.96 · Usine chimique ×0.30 · Usine de traitement du gravier ×0.00 · Carrière de gravier (100 employés) ×0.00 · Poste de bûcheronnage ×0.00 · Pompe à pétrole ×0.05  
→ employés ≈ 146 (hors bâtiments à effectif inconnu)

**Briqueterie** : Briqueterie ×1.00 · Usine de traitement du charbon ×0.28 · Mine de charbon ×0.06  
→ employés ≈ 93

**Cimenterie** : Cimenterie ×1.00 · Usine de traitement du charbon ×0.18 · Mine de charbon ×0.04 · Usine de traitement du gravier ×2.56 · Carrière de gravier (100 employés) ×0.88  
→ employés ≈ 168

**Centrale à béton** : Centrale à béton ×1.00 · Usine de traitement du gravier ×2.59 · Carrière de gravier (100 employés) ×0.89 · Cimenterie ×0.37 · Usine de traitement du charbon ×0.07 · Mine de charbon ×0.02  
→ employés ≈ 148

**Usine de panneaux préfabriqués** : Usine de panneaux préfabriqués ×1.00 · Cimenterie ×0.41 · Usine de traitement du charbon ×0.07 · Mine de charbon ×0.02 · Usine de traitement du gravier ×1.84 · Carrière de gravier (100 employés) ×0.63  
→ employés ≈ 173

**Centrale d'asphalte** : Centrale d'asphalte ×1.00 · Raffinerie ×0.27 · Pompe à pétrole ×9.52 · Usine de traitement du gravier ×1.52 · Carrière de gravier (100 employés) ×0.52  
→ employés ≈ 213 (hors bâtiments à effectif inconnu)

**Aciérie** : Aciérie ×1.00 · Usine de traitement du fer ×1.90 · Mine de fer ×0.43 · Usine de traitement du charbon ×2.98 · Mine de charbon ×0.68  
→ employés ≈ 829

**Usine de composants mécaniques** : Usine de composants mécaniques ×1.00 · Aciérie ×0.51 · Usine de traitement du fer ×0.97 · Mine de fer ×0.22 · Usine de traitement du charbon ×1.52 · Mine de charbon ×0.35  
→ employés ≈ 424 (hors bâtiments à effectif inconnu)

**Usine de plastiques** : Usine de plastiques ×1.00 · Pompe à pétrole ×4.49 · Usine chimique ×3.67 · Usine de traitement du gravier ×0.03 · Carrière de gravier (100 employés) ×0.01 · Poste de bûcheronnage ×0.02 · Grand champ ×3.48  
→ employés ≈ 222 (hors bâtiments à effectif inconnu)

**Usine de composants électriques** : Usine de composants électriques ×1.00 · Usine de plastiques ×0.23 · Pompe à pétrole ×1.27 · Usine chimique ×2.31 · Usine de traitement du gravier ×0.02 · Carrière de gravier (100 employés) ×0.01 · Poste de bûcheronnage ×0.01 · Grand champ ×2.20 · Aciérie ×0.03 · Usine de traitement du fer ×0.07 · Mine de fer ×0.01 · Usine de traitement du charbon ×0.10 · Mine de charbon ×0.02  
→ employés ≈ 319 (hors bâtiments à effectif inconnu)

**Atelier d'assemblage électronique** : Atelier d'assemblage électronique ×1.00 · Usine de composants électriques ×0.40 · Usine de plastiques ×0.43 · Pompe à pétrole ×2.04 · Usine chimique ×2.18 · Usine de traitement du gravier ×0.02 · Carrière de gravier (100 employés) ×0.01 · Poste de bûcheronnage ×0.01 · Grand champ ×2.06 · Aciérie ×0.07 · Usine de traitement du fer ×0.12 · Mine de fer ×0.03 · Usine de traitement du charbon ×0.19 · Mine de charbon ×0.04 · Usine de composants mécaniques ×0.10  
→ employés ≈ 396 (hors bâtiments à effectif inconnu)

**Usine d'aluminium** : Usine d'aluminium ×1.00 · Usine d'alumine ×1.58 · Usine de traitement de la bauxite ×1.62 · ⚠ raw_bauxite (débit inconnu) · Usine chimique ×8.14 · Usine de traitement du gravier ×0.07 · Carrière de gravier (100 employés) ×0.02 · Poste de bûcheronnage ×0.04 · Grand champ ×7.73 · Pompe à pétrole ×1.40  
→ employés ≈ 1471 (hors bâtiments à effectif inconnu)

**Fabrication de combustible nucléaire** : Fabrication de combustible nucléaire ×1.00 · Usine de conversion de l'uranium ×0.42 · Usine de traitement de l'uranium ×0.49 · Mine d'uranium ×0.24 · Usine chimique ×1.03 · Usine de traitement du gravier ×0.01 · Carrière de gravier (100 employés) ×0.00 · Poste de bûcheronnage ×0.00 · Grand champ ×0.98 · Pompe à pétrole ×0.18  
→ employés ≈ 86 (hors bâtiments à effectif inconnu)

## 4. Utilitaires et logements (partiel)

| Bâtiment | Données | Fiabilité |
|---|---|---|
| Centrale à charbon | {"workers": 20, "outputs": {"power_MWh": 1400}, "inputs": {"coal": 24, "water_m3": 0.4}} | faible : unités du wiki ambiguës |
| Centrale nucléaire (1 réacteur) | {"workers": "40 / 20 (2 valeurs sur le wiki)", "outputs": {"power_MWh": 4680, "nuclear_waste": 0.02}} | faible : combustible consommé non trouvé |
| Station de traitement d'eau (petite) | {"workers": 5, "outputs": {"water_m3": 120}} | moyenne |
| Station d'épuration (petite) | {"workers": 10} | faible : débits ambigus |
| Station d'épuration (grande) | {"workers": 20} | faible : débits ambigus |
| Immeuble préfabriqué (moyen) | {"residents_cap": 75, "power_MWh": 4.4, "heat_tank_m3": 5, "water_m3": 3.29, "quality_pct": 83} | moyenne |
| Grand immeuble (type 464, khrouchtchevka) | {"residents_cap": 138, "power_MWh": 8.3, "heat_tank_m3": 9, "water_m3": 6.21, "quality_pct": 68} | moyenne |

## 5. Non couvert

Services (commerces, écoles, hôpitaux, police, pompiers…), pompes/raffineries à gaz, recyclage et déchets, production de véhicules, chauffage (chiffres trop ambigus), bâtiments Early Start (anciennes versions). Les sources consultées ne donnaient pas de chiffres exploitables.

## Sources
- [Bloxodes — Production Buildings](https://bloxodes.com/wiki/workers-resources-soviet-republic/production-buildings)
- [Bloxodes — Resources](https://bloxodes.com/wiki/workers-resources-soviet-republic/resources)
- [Wiki officiel — Residential buildings](https://wiki.hoodedhorse.com/Workers_Resources_Soviet_Republic/Residential_buildings)
- [Wiki officiel — Power plants](https://wiki.hoodedhorse.com/Workers_Resources_Soviet_Republic/Power_plants)
- [Wiki officiel — Heat](https://hoodedhorse.com/wiki/Workers_Resources_Soviet_Republic/Heat)
- [Wiki officiel — Water treatment plant](https://wiki.hoodedhorse.com/Workers_Resources_Soviet_Republic/Water_treatment_plant)
- [Wiki officiel — Sewage](https://hoodedhorse.com/wiki/Workers_Resources_Soviet_Republic/Sewage)
- [Wiki officiel — Coal mine](https://wiki.hoodedhorse.com/Workers_Resources_Soviet_Republic/Coal_mine)