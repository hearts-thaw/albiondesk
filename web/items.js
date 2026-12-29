import { craftNames, recipes } from './catalog.js';

const materials = [
  [
    'ORE',
    'METALBAR',
    'Metal bars',
    'Thetford',
    'Copper Ore|Tin Ore|Iron Ore|Titanium Ore|Runite Ore|Meteorite Ore|Adamantium Ore',
    'Copper Bar|Bronze Bar|Steel Bar|Titanium Steel Bar|Runite Steel Bar|Meteorite Steel Bar|Adamantium Steel Bar',
  ],
  [
    'WOOD',
    'PLANKS',
    'Planks',
    'Fort Sterling',
    'Birch Logs|Chestnut Logs|Pine Logs|Cedar Logs|Bloodoak Logs|Ashenbark Logs|Whitewood Logs',
    'Birch Planks|Chestnut Planks|Pine Planks|Cedar Planks|Bloodoak Planks|Ashenbark Planks|Whitewood Planks',
  ],
  [
    'FIBER',
    'CLOTH',
    'Cloth',
    'Lymhurst',
    'Cotton|Flax|Hemp|Skyflower|Amberleaf Cotton|Sunflax|Ghost Hemp',
    'Simple Cloth|Neat Cloth|Fine Cloth|Ornate Cloth|Lavish Cloth|Opulent Cloth|Baroque Cloth',
  ],
  [
    'HIDE',
    'LEATHER',
    'Leather',
    'Martlock',
    'Rugged Hide|Thin Hide|Medium Hide|Heavy Hide|Robust Hide|Thick Hide|Resilient Hide',
    'Stiff Leather|Thick Leather|Worked Leather|Cured Leather|Hardened Leather|Reinforced Leather|Fortified Leather',
  ],
  [
    'ROCK',
    'STONEBLOCK',
    'Stone blocks',
    'Bridgewatch',
    'Limestone|Sandstone|Travertine|Granite|Slate|Basalt|Marble',
    'Limestone Block|Sandstone Block|Travertine Block|Granite Block|Slate Block|Basalt Block|Marble Block',
  ],
];
const names = {},
  types = {},
  rawCount = [0, 0, 1, 2, 2, 3, 4, 5, 5];
const id = (f, t, e, ref) => 'T' + t + '_' + materials[f][+ref] + (e ? '_LEVEL' + e + '@' + e : '');
function enchants(f, t) {
  return t < 4 ? [0] : f === 4 ? [0, 1, 2, 3] : [0, 1, 2, 3, 4];
}
for (let f = 0; f < materials.length; f++)
  for (let t = 2; t <= 8; t++)
    for (let ref = 0; ref < 2; ref++)
      for (const e of enchants(f, t)) {
        if (f === 4 && ref && e) continue;
        const k = id(f, t, e, ref);
        names[k] = 'T' + t + (t > 3 ? '.' + e : '') + ' ' + materials[f][4 + ref].split('|')[t - 2];
        types[k] = { f, t, e, ref };
      }
// Recipe record = [group, specialist city, graded, [[yield, silver, base focus, ingredients]]]
// Ingredient = [unique id, count, returnable, inherits output quality].
const grades = ['', 'Normal', 'Good', 'Outstanding', 'Excellent', 'Masterpiece'];
const graded = (k, q) => (q > 1 && recipes[k]?.[2] ? k + '#' + q : k);
const craftItems = new Map();
for (const [k, name] of Object.entries(craftNames)) {
  const t = Number(k.match(/^T([1-8])_/)?.[1] || 0),
    e = Number(k.split('@')[1] || 0);
  const grade = recipes[k]?.[2];
  if (!names[k]) {
    for (let i = 1; i <= (grade ? 5 : 1); i++) {
      const key = graded(k, i);
      types[key] = { f: 5, t, e, ref: 0 };
      names[key] =
        (t ? 'T' + t + (t > 3 || e ? '.' + e : '') : 'Item') +
        ' ' +
        name +
        (grade ? ' · ' + grades[i] : '');
    }
  }
  if (!recipes[k]) continue;
  const group = recipes[k][0],
    tag = group + '|' + name;
  if (!craftItems.has(tag)) craftItems.set(tag, { name, group, options: [] });
  craftItems.get(tag).options.push({ t, e, k });
}
const craftList = [...craftItems.values()].sort((a, b) => a.name.localeCompare(b.name));
function marketId(o) {
  const key = String(o.ItemTypeId),
    level = Number(o.EnchantmentLevel || 0);
  if (!Number.isInteger(level) || level < 0 || level > 4 || !/^[A-Z0-9_]+(?:@[1-4])?$/.test(key))
    return;
  const [root, suffix] = key.split('@');
  if (level && suffix && level !== +suffix) return;
  const m =
    /^T([2-8])_(ORE|WOOD|FIBER|HIDE|ROCK|METALBAR|PLANKS|CLOTH|LEATHER|STONEBLOCK)(?:_LEVEL([1-4]))?$/.exec(
      root,
    );
  let e = Number(suffix || level),
    k;
  if (m) {
    if (e && m[3] && e !== +m[3]) return;
    e = e || Number(m[3] || 0);
    k = 'T' + m[1] + '_' + m[2] + (e ? '_LEVEL' + e + '@' + e : '');
  } else {
    k = root + (e ? '@' + e : '');
    if (!Object.hasOwn(names, k) && Object.hasOwn(names, root) && /_LEVEL[1-4]$/.test(root))
      k = root;
  }
  const quality = Number(o.QualityLevel || 1);
  if (!Object.hasOwn(names, k) || !Number.isInteger(quality) || quality < 1 || quality > 5) return;
  return graded(k, quality);
}

export { materials, names, types, rawCount, id, enchants, grades, graded, craftList, marketId };
