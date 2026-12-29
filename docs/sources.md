[AlbionDesk](../README.md) / Data sources

# Data sources and credits

The bundled recipe catalog is derived from the [Albion Online Data Project’s game data dumps](https://github.com/ao-data/ao-bin-dumps). It contains English item names, recipes and production modifiers. AlbionDesk loads the catalog locally. Market prices come from your own inputs or the [Albion Data Client](https://github.com/ao-data/albiondata-client). The demo uses fictional prices.

## Catalog inputs

The table records the SHA-256 digests of the local source files used to reproduce the bundled catalog. Upstream files can change after game updates.

| File in ao-bin-dumps | SHA-256 |
| --- | --- |
| `items.json` | `9b6346d1ed5cc9be2dde9af54cb47ade1d94dd9efeaafb099cdf38e5a185b956` |
| `formatted/items.json` | `06f2b8845f2a72683feb5c7c7229a2c7a6a57eefa71ba7af80d3a4d9b320fdcb` |
| `craftingmodifiers.json` | `48c3f1477e7ce603359a6034c9594eb503e47b4f029d66cb005413874d4f1996` |

The [catalog generator](../tools/catalog.py) selects supported item categories and skips exchanges, gold purchases and recipes with unresolved ingredients. Compare the results with the game after updates. The packaged catalog contains 456 searchable items, 7,634 tier and enchantment combinations and 10,909 recipe options.

## Further reading

- [Albion Online refining guide](https://albiononline.com/news/guide-refining)
- [Albion Online crafting guide](https://albiononline.com/news/guide-crafting)
- [Albion Free Market refining guide](https://albionfreemarket.com/articles/view/albion-online-refining-guide)
- [Albion Data Client setup](https://www.albion-online-data.com/client) and [FAQ](https://www.albion-online-data.com/client-faq)

Albion Online and its game content belong to their respective rights holders. This project is independent of Sandbox Interactive and the Albion Online Data Project.
