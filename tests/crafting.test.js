import A from 'node:assert/strict';
import { recipes } from '../web/catalog.js';
import { names, graded, craftList } from '../web/items.js';
import { parseOrder } from '../web/market.js';
import { base } from '../web/refining.js';
import { craftPlan } from '../web/crafting.js';

const near = (x, y) => A.ok(Math.abs(x - y) < 1e-5, x + ' != ' + y);
const book = new Map(),
  normal = {
    ...base,
    n: 10,
    quality: 1,
    city: '*',
    alt: 0,
    fee: 37,
    rrr: null,
    focus: false,
    item: 'T5_2H_AXE_AVALON@4',
  };
let count = 0;
function parse(k, quality = 1) {
  return parseOrder(
    {
      ItemTypeId: k,
      Id: 1,
      QualityLevel: quality,
      LocationId: 3008,
      UnitPriceSilver: 10000,
      Amount: 10,
      AuctionType: 'offer',
    },
    Date.now(),
  )?.item;
}
for (const [item, [group, city, quality, vars]] of Object.entries(recipes)) {
  A.equal(parse(item), item);
  A.equal(parse(item, 5), graded(item, 5));
  for (let alt = 0; alt < vars.length; alt++) {
    const c = { ...normal, item, alt },
      pr = { ['sell' + item]: 1177 };
    const [y, fee, focus, parts] = vars[alt];
    A.ok(y >= 1 && y % 1 === 0 && fee >= 0 && parts.length);
    for (const [k, q] of parts) {
      A.ok(q >= 1 && names[k]);
      A.equal(parse(k), k);
      pr['buy' + k] = 100;
    }
    const r = craftPlan(book, c, pr);
    A.ok(Number.isFinite(r.cost) && Number.isFinite(r.profit), item);
    A.equal(r.output, c.n * y);
    for (const x of r.inputs) {
      A.ok(x.start >= x.used - 1e-6 && x.start >= x.count);
      if (!x.canReturn) A.equal(x.start, x.used);
    }
    near(r.cost, r.inputs.reduce((v, x) => v + x.used * 100, 0) + (c.fee + fee) * c.n);
    near(r.profit, r.output * 1177 * 0.935 - r.cost);
    A.ok(r.breakEven * r.output * 0.935 >= r.cost - 1e-6);
    A.ok((r.breakEven - 1) * r.output * 0.935 < r.cost);
    count++;
  }
}
const pr = {
  buyT5_ARTEFACT_2H_AXE_AVALON: 100000,
  'buyT5_METALBAR_LEVEL4@4': 1200,
  'buyT5_PLANKS_LEVEL4@4': 800,
  'sellT5_2H_AXE_AVALON@4': 230000,
};
const plan = (settings = {}, manual = pr, methods = {}) =>
  craftPlan(book, { ...normal, ...settings }, manual, methods);
let r = plan();
near(r.cost, ((20 * 1200 + 12 * 800) * 10) / 1.33 + 1000000 + 370);
near(plan({ focus: true }).rate, 1 - 1 / 1.92);
near(plan({ city: 'Lymhurst', bonus: 10 }).rate, 1 - 1 / 1.28);
near(plan({ rrr: 35, focus: true, bonus: 10 }).rate, 0.35);
near(plan({ buy: 'order' }).material, r.material * 1.025);
near(plan({ premium: false, relist: 2 }).sale.fee, 0.155);
near(plan({ sell: 'instant' }).sale.fee, 0.04);
let owned = plan(
  {},
  { ...pr, sellT5_ARTEFACT_2H_AXE_AVALON: 100000 },
  { T5_ARTEFACT_2H_AXE_AVALON: 'own' },
);
near(owned.material, r.material - 40000);
near(owned.upfront, r.upfront - 1000000);
A.equal(plan({ fee: null }).profit, null);
A.equal(plan({}, {}).profit, null);
A.equal(plan({ n: 1 }).inputs[1].start, 20);
A.equal(plan({ alt: 1 }).profit, null);
console.log(
  'PASS',
  craftList.length,
  'items',
  Object.keys(recipes).length,
  'tier / enchantment combinations',
  count,
  'recipes',
);
