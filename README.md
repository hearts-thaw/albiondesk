# <img src="web/icon.svg" width="32" alt=""> AlbionDesk

**Should you refine your ore, sell it now, or use the bars to craft gear?** AlbionDesk compares those choices in Albion Online using prices you scan in game or enter by hand.

[Quick start](#quick-start) · [Connect Albion Data Client](docs/setup.md) · [Calculation guide](docs/guide.md) · [Development](CONTRIBUTING.md)

![AlbionDesk compares 150,144 silver from selling materials with 162,176.26 from refining and selling in a fictional T5.1 batch.](docs/images/stock.png)

In this demo, refining earns **12,032 more silver** than selling the same materials. Add 15,000 silver in extra hauling and selling the materials wins by **2,968**.

## Quick start

Download **Code → Download ZIP** and extract the entire folder, or clone the repository. Pick one launcher.

| Platform | Start AlbionDesk |
| --- | --- |
| Windows | Double-click `Start.cmd` to use Windows PowerShell. |
| Windows with Python | Run `py -3 serve.py` in the project folder. |
| macOS or Linux | Run `python3 serve.py` in the project folder. |

The launcher opens [localhost:8776](http://localhost:8776/) in your browser. Leave the console open while you use the app. Press **Ctrl+C** to stop it. No build step, package installation or game login is required for the demo.

**Try it in a minute.** Click **Try demo → Leftovers**. Change **Extra hauling** to `15000` and watch the recommendation change. Use **Exit demo** to return to your own prices.

## What you can compare

| Tab | What it shows |
| --- | --- |
| Opportunities | 130 refining recipes ranked by projected batch profit, with a minimum ROI filter. |
| [Batch planner](docs/guide.md#plan-a-refining-batch) | Which inputs to buy, where to buy them, and when refining lower tiers yourself costs less. |
| [Crafting](docs/guide.md#price-a-craft) | 456 searchable items, ingredient choices, costs per unit, upfront silver and break-even prices. |
| [Leftovers](docs/guide.md#refine-or-sell) | The extra silver you could earn by refining materials you already own. |
| Market scans | Prices, quantities and scan ages by city and market side. Clear stale orders or export a CSV. |

## Use your own prices

Enter unit prices in a calculator, or [connect Albion Data Client](docs/setup.md) and open market listings in game. AlbionDesk reads its local WebSocket and stores scans in your browser. The client manages its own uploads separately.

**Before trading**, check order depth, travel costs and the station fee. Refining takes silver per 100 nutrition. Crafting takes silver per craft. The [calculation guide](docs/guide.md) explains what the estimates include.

## License and credits

AlbionDesk’s original code and documentation are available under the [MIT License](LICENSE). The license excludes third-party game data, including the item names and recipes in `web/catalog.js`, and grants no rights to third-party trademarks.

See [Third-party notices](THIRD_PARTY_NOTICES.md) for the catalog’s licensing status and [Data sources and credits](docs/sources.md) for the source files used to build it.

AlbionDesk is an independent fan project. Neither Sandbox Interactive GmbH nor the Albion Online Data Project is affiliated with or endorses AlbionDesk.
