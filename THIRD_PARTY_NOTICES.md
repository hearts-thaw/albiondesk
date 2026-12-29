# AlbionDesk third-party notices

The [MIT License](LICENSE) covers AlbionDesk’s original code and documentation. Third-party materials remain subject to their own terms.

## Albion Online

Albion Online is a game by [Sandbox Interactive GmbH](https://albiononline.com/). The game’s names, trademarks and content belong to their respective rights holders. AlbionDesk is an unofficial community project. It is independent of Sandbox Interactive and the Albion Online Data Project.

## Bundled crafting catalog

AlbionDesk includes a generated catalog in `web/catalog.js`. It contains English item names, identifiers, crafting recipes and production bonuses derived from the Albion Online Data Project’s [ao-data/ao-bin-dumps](https://github.com/ao-data/ao-bin-dumps) repository.

The catalog generator selects and reformats records from `items.json`, `formatted/items.json` and `craftingmodifiers.json`. The [data sources and credits](docs/sources.md) page lists the checksums of the inputs used for this version.

**Redistribution rights remain unconfirmed.** The upstream repository did not list an explicit redistribution license for the data at the time of review. AlbionDesk’s MIT License excludes this game data. This notice identifies the source and grants no permission to redistribute the catalog. Check the applicable terms or obtain permission from the relevant rights holders before republishing it.

## Optional Albion Data Client

[Albion Data Client](https://github.com/ao-data/albiondata-client) is a separate application maintained by the Albion Online Data Project. Its source code is available under its own [MIT License](https://github.com/ao-data/albiondata-client/blob/master/LICENSE).

AlbionDesk does not bundle the client. If you run it separately with WebSockets enabled, AlbionDesk can read market orders from its local feed. The client’s software license does not establish redistribution rights for the game data described above.
