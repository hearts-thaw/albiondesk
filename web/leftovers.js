import { id, rawCount, types } from './items.js';
import { quote } from './market.js';
import { factor } from './refining.js';

// One-step opportunity cost for stock already owned. Both exits are instant sales.
// The per-unit calculation is a long-run comparison. Batch mode values the same
// matched inputs in both scenarios and leaves unused inventory out of both.
function stockRecipe(f, t, e) {
  const stone = f === 4,
    units = stone ? 2 ** e : 1;
  const raw = id(f, t, e, 0),
    lower = t === 2 ? null : id(f, t - 1, t === 4 || stone ? 0 : e, 1),
    out = id(f, t, stone ? 0 : e, 1);
  return { raw, lower, out, units, rawUnits: rawCount[t], lowerUnits: lower ? units : 0 };
}
function stockCompare(book, c, qtyRaw = null, qtyLower = null, prices = {}) {
  const { raw, lower, out, units, rawUnits, lowerUnits } = stockRecipe(c.f, c.t, c.e);
  const mult = factor(c, c.t) / 100,
    keep = c.premium ? 0.96 : 0.92;
  const rate = 1 - 1 / mult;
  const fee = c.t === 2 ? 0 : (2 ** (c.t + types[out].e) * 0.1125 * c.station) / 100;
  const batch = qtyRaw !== null || (lower && qtyLower !== null) ? true : false;
  const missing = !!(batch && (qtyRaw == null || (lower && qtyLower == null)));
  const sets =
    batch && !missing
      ? Math.min(
          Math.floor(qtyRaw / rawUnits),
          lower ? Math.floor(qtyLower / lowerUnits) : Infinity,
        )
      : 0;
  const validBatch = batch && !missing && sets > 0;
  const volume = validBatch ? Math.round(sets * mult * units * 100) / 100 : 1;
  const rawUsed = validBatch ? sets * rawUnits : rawUnits / (units * mult);
  const lowerUsed = validBatch ? sets * lowerUnits : lowerUnits / mult;
  const ask = (item, amount, city) => {
    const price = prices[item];
    const overrides = price > 0 ? { ['sell' + item]: price } : {};
    // Per-unit view uses the best individual bid. Batch view walks the book.
    const q = quote(
      book,
      { ...c, dst: city, sell: 'instant' },
      item,
      validBatch ? amount : 1,
      true,
      overrides,
    );
    if (!validBatch && q.ok) {
      q.qty = amount;
      q.gross = q.price * amount;
      q.total = q.gross * keep;
    }
    return q;
  };
  const r = ask(raw, rawUsed, c.src),
    l = lower ? ask(lower, lowerUsed, c.src) : null,
    s = ask(out, volume, c.dst);
  const quotes = [r, ...(l ? [l] : []), s],
    complete = quotes.every((q) => q.ok);
  const usable = !batch || validBatch;
  const sellNow = usable && r.ok && (!l || l.ok) ? r.total + (l ? l.total : 0) : null;
  const station = fee * volume,
    haul = validBatch ? c.haul : 0;
  const refine = usable && s.ok ? s.total - station - haul : null;
  const difference = complete && usable ? refine - sellNow : null;
  const delta = difference === null ? null : difference / volume;
  const threshold = sellNow === null ? null : (sellNow + station + haul) / (volume * keep);
  return {
    raw,
    lower,
    out,
    units,
    rawUnits,
    lowerUnits,
    rawUsed,
    lowerUsed,
    qtyRaw,
    qtyLower,
    mult,
    rate,
    fee,
    station,
    keep,
    haul,
    batch,
    validBatch,
    missing,
    sets,
    volume,
    r,
    l,
    s,
    quotes,
    complete,
    sellNow,
    refine,
    difference,
    delta,
    threshold,
  };
}

export { stockRecipe, stockCompare };
