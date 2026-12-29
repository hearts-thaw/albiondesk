[AlbionDesk](README.md) / Development

# Working on AlbionDesk

Run `python3 serve.py` from the repository root, then reload the browser after editing. On Windows, use `py -3 serve.py` or `Start.cmd`. The app uses browser ES modules. There is no bundler or package install step.

## Where to make changes

| File | Responsibility |
| --- | --- |
| [web/app.js](web/app.js) | Tab state, local storage, WebSocket events, rendering and CSV downloads |
| [web/index.html](web/index.html) and [web/styles.css](web/styles.css) | Page structure, forms and responsive layout |
| [web/market.js](web/market.js) | Order validation, expiry, order book depth and fees |
| [web/items.js](web/items.js) | Item identifiers, quality and searchable names |
| [web/refining.js](web/refining.js) | Lower-tier routes, returns and station costs |
| [web/leftovers.js](web/leftovers.js) | Instant-sale comparison for materials on hand |
| [web/crafting.js](web/crafting.js) | Ingredient requirements, expected consumption and cash needed |
| [web/demo.js](web/demo.js) | Fictional orders used by the demo and regression tests |

Keep the legacy storage key in place when changing the interface. Test migrations in a separate browser profile. Use fictional orders for issues and screenshots. Keep personal market exports and client configuration out of commits.

## Run checks

Use Node.js 20+ for calculation tests and Python 3.8+ for the launcher checks. Stop any running launcher first so the tests can bind to port 8776.

```sh
node --test
python3 tests/test_launcher.py
```

On Windows, use `py -3` in place of `python3`. The launcher test runs the Windows command file on Windows and the Python server elsewhere. GitHub Actions runs both platforms.

For a browser check, try the [demo](README.md#quick-start), change hauling until the recommendation switches, export a CSV, then exit demo and check your original settings. For UI changes, include a screenshot and the browser width.

## Refresh recipes

Run `python3 tools/catalog.py /path/to/ao-bin-dumps` with a local copy of the [three source files](docs/sources.md) in their original directory structure. This regenerates `web/catalog.js`. Review the changes, run the tests and update the counts and file digests in the documentation. Do not edit the generated file by hand.

## Package a release

Run `python3 tools/package.py`. The script writes `dist/AlbionDesk.zip` with the app, launchers, example configuration and player documentation. Extract the archive into a fresh folder and try the demo before attaching it to a GitHub release.
