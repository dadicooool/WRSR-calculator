# WRSR Calculator

An unofficial community tool for planning trade and production chains in
**Workers & Resources: Soviet Republic**.

Run it in your browser: <https://dadicooool.github.io/WRSR-calculator/>

Developed with AI assistance: **OpenCode**, using the **Big Pickle** model.

## What you can do

- **Prices**: browse every resource, compare sell and buy prices, and see which
  buildings produce or consume each resource. Search and sort the table to find
  what you need. Edit prices manually, or import the current prices from a game
  save (`stats.ini`).
- **Chains** (default tab): rank products by profitability per month, switch
  between all buildings and the buildings available at the start of a game, and
  select several products to display and compare their full production chains.
  A per-building calculator below the ranking estimates the material margin for
  a chosen output and quantity. Send any chain to the city planner with
  **Add to city**.
- **City**: pick target productions (tonnes/day or a number of final buildings).
  Shared upstream stages are merged instead of counted twice. The plan lists
  required and installed buildings, utilization, material balance, imports and
  exports, then derives the population, jobs, housing, power, water, heat,
  wastewater, waste and services needed to make the city work. A consolidated
  budget offsets citizen consumption against what the production plan already
  produces.
- **Settings**: choose the language and currency, edit missing prices or
  building data, and reset your changes.
- **French and English interface**, selectable at any time.

## How calculations work

- Prices are **explicit**: every resource has its own buy and sell price in
  roubles and dollars. Importing a save reads the purchase and sell prices
  directly from the game.
- Roubles and dollars are **kept separate**: the calculator never converts
  between currencies.
- Margin only deducts **material costs**. Workers, electricity and water are
  displayed for information and are not subtracted.
- Negative prices (for example waste) follow the same mathematical rule and
  display a warning.
- Monthly margins assume a **30-day month**.
- City infrastructure values (housing, utilities, services, per-citizen
  consumption) are **manual planning estimates**, not extracted from game files.
  They are clearly marked in the interface and can be adjusted in
  `src/data/city.json`.

## Your data

The calculator runs entirely in your browser. Settings, data edits and city
plans are saved locally, with no account and no backend. City plans can also be
exported and imported as JSON files. Old scenario links are converted to city
targets when possible.

## Data sources and accuracy

Production and price data are based on community sources (Bloxodes and the
official Hooded Horse wiki). Values are estimates and may differ from your game
version; check important figures in game before relying on them.

## Credits

Thanks to the community sources and to the players who share game data.

## Disclaimer

This is an unofficial community project provided for informational purposes. It
is not affiliated with the developers or publishers of *Workers & Resources:
Soviet Republic*. Game names, data and assets belong to their respective owners.
