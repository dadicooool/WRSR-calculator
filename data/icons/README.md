# Icônes découpées

Les planches `data/source/icones1.jpg` et `icones2.jpg` ont été découpées en
**52 icônes PNG 256×256 avec fond transparent**. Elles ont ensuite été renommées
avec l'identifiant de leur ressource dans `public/icons/` (ex. `steel.png`,
`uranium_oxide.png`). L'icône supplémentaire `icon-19`, qui était un doublon, a
été supprimée : il reste **51 icônes** pour les 51 ressources commercialisables.

Les 4 ressources non commercialisables (`concrete`, `asphalt`, `uf6`,
`nuclear_fuel`) n'ont pas d'icône.

## Documents de référence

- `data/icons/_preview.png` : planche de contrôle numérotée d'origine.
- `data/icons/_manifest.csv` : position d'origine de chaque numéro.

## Régénérer

```bash
python3 scripts/slice-icons.py
```

Le script utilise Pillow et numpy. Il supprime le fond blanc par remplissage
depuis les bords (les blancs internes à l'icône sont conservés), puis
redimensionne avec un alpha prémultiplié pour éviter les halos.

> Attention : après le renommage des icônes, relancer ce script recrée les 52
> fichiers `icon-NN.png` à côté des icônes nommées. Il ne faut l'utiliser que si
> l'on veut refaire le découpage depuis les planches d'origine.
