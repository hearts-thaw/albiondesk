import { id, rawCount } from './items.js';
import { quote } from './market.js';

const base = {
  f: 0,
  t: 4,
  e: 0,
  n: 100,
  buy: 'instant',
  sell: 'list',
  src: '*',
  dst: '*',
  start: 0,
  station: 500,
  haul: 0,
  bonus: 0,
  focus: 'off',
  premium: true,
  age: 60,
  relist: 0,
  goal: 20,
};
function factor(c, t) {
  return 158 + c.bonus + (c.focus === 'all' || (c.focus === 'last' && c.t === t) ? 59 : 0);
}
// Reserve a complete last recipe. Returned materials from that last craft
// cannot help pay for it. No credit for the final leftovers.
function inputQty(crafts, units, bonus) {
  return Math.ceil(((crafts - 1) * units * 100) / bonus) + units;
}
function plan(book, c, manual = {}) {
  const stone = c.f === 4,
    multi = stone ? 2 ** c.e : 1,
    output = Math.ceil(c.n / multi) * multi;
  const sale = quote(book, c, id(c.f, c.t, stone ? 0 : c.e, 1), output, true, manual);
  const variants = [],
    raw = [],
    steps = [];
  let needed = output,
    station = 0;
  for (let t = c.t; t >= 2; t--) {
    const e = t < 4 || (stone && t < c.t) ? 0 : c.e;
    const count = stone && t === c.t ? multi : 1,
      crafts = needed / count,
      bonus = factor(c, t);
    const ore = inputQty(crafts, rawCount[t], bonus),
      lower = t === 2 ? 0 : inputQty(crafts, count, bonus);
    const item = id(c.f, t, stone ? 0 : e, 1),
      fee = t === 2 ? 0 : (needed * 2 ** (t + (stone ? 0 : e)) * 0.1125 * c.station) / 100;
    station += fee;
    steps.unshift({ item, crafts, qty: needed, ore, lower, fee, rate: 100 - 10000 / bonus });
    raw.unshift(quote(book, c, id(c.f, t, e, 0), ore, false, manual));
    const purchases = raw.slice();
    if (lower)
      purchases.unshift(
        quote(book, c, id(c.f, t - 1, t === 4 || stone ? 0 : e, 1), lower, false, manual),
      );
    const missing = purchases.filter((q) => !q.ok).length;
    const materialsCost = missing ? null : purchases.reduce((v, q) => v + q.total, 0);
    const cost = missing ? null : materialsCost + station + c.haul;
    const profit = cost != null && sale.ok ? sale.total - cost : null;
    variants.push({
      t,
      purchases,
      steps: steps.slice(),
      station,
      materialsCost,
      cost,
      missing,
      profit,
      roi: profit == null ? null : (profit / cost) * 100,
      breakEven: cost == null ? null : Math.ceil(cost / output / (1 - sale.fee) - 1e-8),
      target:
        cost == null
          ? null
          : Math.ceil(((cost / output) * (1 + c.goal / 100)) / (1 - sale.fee) - 1e-8),
    });
    needed = lower;
  }
  const selected =
    variants.find((v) => v.t === c.start) ||
    variants.slice().sort((a, b) => a.missing - b.missing || a.cost - b.cost)[0];
  return { ...selected, sale, variants, output };
}

export { base, factor, plan };
