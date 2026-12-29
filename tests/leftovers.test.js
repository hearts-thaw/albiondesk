import A from 'node:assert/strict';
import { names, enchants } from '../web/items.js';
import { unpack, books } from '../web/market.js';
import { base } from '../web/refining.js';
import { stockRecipe, stockCompare } from '../web/leftovers.js';

const near = (v, w) => A.ok(Math.abs(v - w) < 1e-6, v + ' != ' + w);
const b = new Map(),
  c = { ...base, t: 5, e: 1, station: 380 },
  prices = { 'T5_ORE_LEVEL1@1': 515, 'T4_METALBAR_LEVEL1@1': 410, 'T5_METALBAR_LEVEL1@1': 1365 };
const stock = (r, l, adjust = {}, pr = prices, book = b) =>
  stockCompare(book, { ...c, ...adjust }, r, l, pr);
let p = stock(null, null);
near(p.delta, 95.19189873417737);
A.equal(p.batch, false);
p = stock(240, 307);
near(p.volume, 126.4);
near(p.difference, 12032.256);
A.equal(p.lowerUsed, 80);
A.equal(p.sellNow, 150144);
A.equal(stock(1, 1).difference, null);
A.equal(stock(240, null).difference, null);
A.equal(stock(null, 100).delta, null);
A.equal(stock(240, 60).rawUsed, 180);
near(stock(240, 307, { haul: 13000 }).difference, -967.744);
near(stock(240, 307, { premium: false }).difference, 16136 * 0.92 - 27.36 * 126.4);
near(stock(240, 307, { focus: 'all' }).volume, 173.6);
near(stock(240, 307, { bonus: 10 }).volume, 134.4);
let tested = 0;
for (let f = 0; f < 5; f++)
  for (let t = 2; t <= 8; t++)
    for (let e of enchants(f, t)) {
      let recipe = stockRecipe(f, t, e);
      const prices = { [recipe.raw]: 30, [recipe.out]: 2000 };
      if (t > 2) prices[recipe.lower] = 15;
      const q = stock(1000, t === 2 ? null : 100, { f, t, e }, prices);
      A.ok(q.difference > 0 && q.validBatch && q.rawUsed <= 1000 && q.lowerUsed <= 100);
      A.ok(q.quotes.every((x) => names[x.item]));
      near(q.volume * q.delta, q.difference);
      if (t === 2) A.equal(q.station, 0);
      if (f === 4) A.equal(q.units, 2 ** e);
      tested++;
    }
let store = new Map();
const add = (orders) =>
  unpack(
    JSON.stringify({
      topic: 'marketorders.ingest',
      data: {
        Orders: orders.map(
          ([Id, ItemTypeId, Amount, v, LocationId = '0007', AuctionType = 'request']) => ({
            Id,
            ItemTypeId,
            Amount,
            UnitPriceSilver: v * 10000,
            LocationId,
            AuctionType,
          }),
        ),
      },
    }),
    store,
  );
add([
  [1, p.raw, 240, 515],
  [2, p.lower, 80, 410],
  [3, p.out, 50, 1365],
  [4, p.out, 1000, 2500, '0007', 'offer'],
]);
let view = () => stock(240, 307, {}, {}, books(store, 60));
A.equal(view().difference, null);
A.equal(view().s.available, 50);
add([
  [5, p.out, 100, 900],
  [6, p.out, 120, 1999, '4002'],
]);
A.ok(view().difference < 0);
near(view().s.gross, 50 * 1365 + 76.4 * 900);
add([[7, p.out, 200, 1300, '1002']]);
A.equal(view().s.city, 'Lymhurst');
A.equal(view().r.city, 'Thetford');
console.log(
  'PASS',
  tested,
  'leftover recipes, worked example, insufficient depth, weighted bids, tax, mixed cities, Focus & hauling',
);
