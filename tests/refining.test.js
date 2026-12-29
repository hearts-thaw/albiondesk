import A from 'node:assert/strict';
import { names, enchants } from '../web/items.js';
import { parseOrder, unpack, books } from '../web/market.js';
import { base, plan } from '../web/refining.js';

let c = { ...base },
  now = Date.now(),
  s = new Map();
const mk = (Id, ItemTypeId, p, q = 1000, AuctionType = 'offer', LocationId = '0007') => ({
  Id,
  ItemTypeId,
  UnitPriceSilver: p * 10000,
  Amount: q,
  AuctionType,
  LocationId,
});
const wrap = (Orders) => JSON.stringify({ topic: 'marketorders.ingest', data: { Orders } });
const pkt = wrap([
  mk(1, 'T4_ORE', 100, 20),
  mk(2, 'T4_ORE', 150),
  mk(3, 'T3_METALBAR', 120),
  mk(4, 'T4_METALBAR', 420),
  mk(5, 'T4_ORE', 1, 5, 'offer', '3003'),
  mk(6, 'T4_ORE', 1, 5, 'offer', '8888'),
  mk(7, 'T4_METALBAR', 400, 5, 'request'),
]);
unpack(pkt + '\nBAD\n' + pkt, s);
A.equal(s.size, 5);
let b = books(s, 60);
let p = plan(b, c);
A.equal(p.t, 4);
A.equal(p.sale.price, 419);
A.equal(p.purchases[1].gross, 18200);
A.equal(p.purchases[0].qty, 64);
A.equal(p.cost, 26780);
A.equal(p.profit, 41900 * 0.935 - 26780);
A.equal(p.breakEven, 287);
A.equal(plan(b, { ...c, sell: 'instant' }).profit, null);
A.equal(plan(b, { ...c, buy: 'order' }).cost, null);
A.equal(books(s, 60, now + 3700000).size, 0);
unpack(wrap([mk(8, 'T2_ORE', 10), mk(9, 'T3_ORE', 10)]), s);
b = books(s, 60);
A.equal(plan(b, c).t, 2);
A.equal(plan(b, { ...c, start: 4 }).cost, p.cost);
A.equal(plan(b, { ...c, premium: false, relist: 1 }).sale.fee, 0.13);
A.equal(plan(b, { ...c, focus: 'last' }).purchases.at(-1).qty, 94);
A.equal(parseOrder(mk(3, 'T5_PLANKS_LEVEL2@2', 100), now).item, 'T5_PLANKS_LEVEL2@2');
A.equal(
  parseOrder({ ...mk(3, 'T5_PLANKS', 100), EnchantmentLevel: 2 }, now).item,
  'T5_PLANKS_LEVEL2@2',
);
const q = plan(b, { ...c, f: 1, t: 5, e: 2, start: 2 });
A.deepEqual(
  q.steps.map((r) => r.item),
  ['T2_PLANKS', 'T3_PLANKS', 'T4_PLANKS_LEVEL2@2', 'T5_PLANKS_LEVEL2@2'],
);
const stone = plan(b, { ...c, f: 4, t: 5, e: 3, start: 5 });
A.equal(stone.output, 104);
A.equal(stone.steps[0].crafts, 13);
A.equal(stone.purchases[0].item, 'T4_STONEBLOCK');
let routes = 0;
for (let f = 0; f < 5; f++)
  for (let t = 2; t <= 8; t++)
    for (let e of enchants(f, t))
      for (let start = 2; start <= t; start++) {
        let r = plan(b, { ...base, f, t, e, start });
        for (const part of [...r.purchases, r.sale]) {
          A.ok(names[part.item]);
          A.ok(Number.isInteger(part.qty) && part.qty > 0);
        }
        routes++;
      }
console.log('PASS', routes, 'routes plus market and fee checks');
