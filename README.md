# WRSR Calculator

An unofficial community tool for planning trade and production chains in
**Workers & Resources: Soviet Republic**.

Run it in your browser: <https://dadicooool.github.io/WRSR-calculator/>

Developed with AI assistance: **OpenCode**, using the **Big Pickle** model.

## What you can do

- **Prices**: browse every resource, compare sell and buy prices, and see which
  buildings produce or consume each resource. Search and sort the table to find
  what you need.
- **Export** (default tab): rank products by profitability per month, switch
  between all buildings and the buildings available at the start of a game, and
  select several products to display and compare their full production chains.
  A per-building calculator below the ranking estimates the material margin for
  a chosen output and quantity.
- **Scenarios**: combine transformation, import and export lines to plan a
  settlement. Totals are shown separately in roubles and dollars.
- **Settings**: choose the language and currency, adjust the buy multiplier, edit
  missing prices or building data, and reset your changes.
- **French and English interface**, selectable at any time.

## How calculations work

- Prices in the source data are **sell prices**.
- The **buy price** is the sell price multiplied by the buy multiplier
  (1.10 by default). You can change this multiplier in Settings.
- Roubles and dollars are **kept separate**: the calculator never converts
  between currencies.
- Margin only deducts **material costs**. Workers, electricity and water are
  displayed for information and are not subtracted.
- Negative prices (for example waste) follow the same mathematical rule and
  display a warning.
- Monthly margins assume a **30-day month**.

## Your data

The calculator runs entirely in your browser. Settings, data edits and scenarios
are saved locally, with no account and no backend. Scenarios can also be exported
and imported as JSON files or shared by link.

## Data sources and accuracy

Prices and production data are based on community sources (Bloxodes and the
official Hooded Horse wiki). Values are estimates and may differ from your game
version; check important figures in game before relying on them.

## Credits

Thanks to the community sources and to the players who share game data.

## Disclaimer

This is an unofficial community project provided for informational purposes. It
is not affiliated with the developers or publishers of *Workers & Resources:
Soviet Republic*. Game names, data and assets belong to their respective owners.
