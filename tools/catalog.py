"""Rebuild the bundled catalog from a local ao-data/ao-bin-dumps checkout."""

import argparse
import json
import re
from pathlib import Path

TARGET = Path(__file__).resolve().parents[1] / "web" / "catalog.js"
CITIES = {
    "0000": "Thetford", "1000": "Lymhurst", "2000": "Bridgewatch",
    "3004": "Martlock", "4000": "Fort Sterling", "3003": "Caerleon", "5000": "Brecilien",
}
SECTIONS = (
    "weapon", "transformationweapon", "equipmentitem", "consumableitem",
    "simpleitem", "mount", "furnitureitem", "trackingitem",
)
PREFIX = re.compile(r"^(Beginner|Novice|Journeyman|Adept|Expert|Master|Grandmaster|Elder)'s ")


def many(value):
    """The dump uses both singleton objects and arrays for repeated elements."""
    if isinstance(value, list):
        return value
    return [value] if value else []


def item_id(row, level):
    return row["@uniquename"] + (f"@{level}" if level else "")


def group_for(kind, row):
    key = row["@uniquename"]
    category = row.get("@craftingcategory", "")
    shop = row.get("@shopcategory", "")
    if kind == "simpleitem" and not (
        category == "food" or category.startswith("meat_") or key.startswith("T1_FISH")
    ):
        return None
    if kind == "equipmentitem" and not category and not (
        "CAPEITEM" in key or key.endswith("_ROYAL") or key.startswith("T1_")
    ):
        return None
    if category in ("tools", "gatherergear") or kind == "trackingitem" or "_TOOL_" in key:
        return "Tools & gathering"
    if kind in ("weapon", "transformationweapon"):
        return "Weapons"
    if kind == "simpleitem" or category == "food":
        return "Food"
    if category == "potion":
        return "Potions"
    if kind == "mount":
        return "Mounts"
    if kind == "furnitureitem":
        return "Furniture"
    if shop in ("bags", "capes") or category in ("bag", "cape"):
        return "Bags & capes"
    return "Off-hands" if "OFF_" in key else "Armor"


def load(path):
    with path.open(encoding="utf-8-sig") as stream:
        return json.load(stream)


def build(source):
    items = load(source / "items.json")["items"]
    names = {
        x["UniqueName"]: (x["LocalizedNames"] or {}).get("EN-US")
        for x in load(source / "formatted" / "items.json")
    }
    modifiers = load(source / "craftingmodifiers.json")["craftingmodifiers"]
    bonuses = {}
    for location in modifiers["craftinglocation"]:
        city = CITIES.get(location.get("@clusterid"))
        if city:
            for bonus in many(location["craftingmodifier"]):
                if bonus["@value"] == "0.15":
                    bonuses[bonus["@name"]] = city

    def label(key):
        text = names.get(key) or names.get(key.split("@")[0])
        return PREFIX.sub("", text) if text else None

    labels, recipes = {}, {}

    def option(req, output):
        if not req.get("craftresource") or req.get("@swaptransaction"):
            return None
        if int(req.get("@gold", 0)) or req.get("currency"):
            return None
        parts = []
        for part in many(req["craftresource"]):
            key = item_id(part, int(part.get("@enchantmentlevel", 0)))
            if key == output or not label(key):
                return None
            labels[key] = label(key)
            parts.append([
                key, int(part.get("@count", 1)), int(part.get("@maxreturnamount") != "0"),
                int(part.get("@preservequality") == "true"),
            ])
        return [
            int(req.get("@amountcrafted", 1)), int(req.get("@silver", 0)),
            int(req.get("@craftingfocus", 0)), parts,
        ]

    for kind in SECTIONS:
        for row in items[kind]:
            key = row["@uniquename"]
            if not re.match("T[1-8]_", key) or not label(key) or "TEST" in key or "VANITY" in key:
                continue
            group = group_for(kind, row)
            if not group:
                continue
            enchanted = (row.get("enchantments") or {}).get("enchantment")
            for variant in [row, *many(enchanted)]:
                output = item_id(row, int(variant.get("@enchantmentlevel", 0)))
                if output not in names:
                    continue
                options = []
                for req in many(variant.get("craftingrequirements")):
                    recipe = option(req, output)
                    if recipe and recipe not in options:
                        options.append(recipe)
                if options:
                    labels[output] = label(output)
                    city = bonuses.get(row.get("@craftingcategory", ""), "")
                    graded = int(row.get("@maxqualitylevel", "1") == "5")
                    recipes[output] = [group, city, graded, options]
    if not recipes or any(re.search(r'[<>"&]', text) for text in labels.values()):
        raise ValueError("Check the dump schema and item labels before publishing the catalog.")
    return labels, recipes


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Local ao-bin-dumps directory")
    args = parser.parse_args()
    labels, recipes = build(args.source)
    lines = ["// Generated by tools/catalog.py. Update the source dumps instead of editing this file."]
    for name, entries in (("craftNames", labels), ("recipes", recipes)):
        lines.append("export const " + name + " = {")
        lines.append(",\n".join(
            "  " + json.dumps(key) + ": " + json.dumps(value, separators=(",", ":"), ensure_ascii=False)
            for key, value in entries.items()
        ))
        lines.append("};")
    TARGET.write_bytes(("\n".join(lines) + "\n").encode())
    print(f"Generated {len(recipes):,} tier and enchantment combinations.")


if __name__ == "__main__":
    main()
