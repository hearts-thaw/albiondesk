"""Build the player download from an explicit list of distribution files."""

from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = ROOT / "dist" / "AlbionDesk.zip"
FILES = (
    "Start.cmd", "serve.py", "config.example.yaml",
    "web/index.html", "web/styles.css", "web/icon.svg", "web/app.js", "web/items.js",
    "web/catalog.js", "web/demo.js", "web/market.js", "web/refining.js",
    "web/leftovers.js", "web/crafting.js",
    "docs/setup.md", "docs/guide.md",
    "docs/images/stock.png", "docs/images/craft.png", "docs/images/plan.png",
)


def main():
    ARCHIVE.parent.mkdir(exist_ok=True)
    with ZipFile(ARCHIVE, "w", compression=ZIP_DEFLATED, compresslevel=9) as archive:
        for name in FILES:
            archive.write(ROOT / name, "AlbionDesk/" + name)
        for name in ("README.md", "docs/sources.md"):
            text = (ROOT / name).read_text(encoding="utf-8")
            text = text.replace(" · [Development](CONTRIBUTING.md)", "")
            text = text.replace("Download **Code → Download ZIP** and extract the entire folder, "
                                "or clone the repository.", "Extract the entire ZIP.")
            text = text.replace("[catalog generator](../tools/catalog.py)", "catalog generator")
            archive.writestr("AlbionDesk/" + name, text)
    print(ARCHIVE)


if __name__ == "__main__":
    main()
