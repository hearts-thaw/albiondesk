import { recipes } from './catalog.js';
import { graded } from './items.js';
import { quote } from './market.js';

function craftPlan(book, c, prices = {}, methods = {}) {
  const [, special, , variants] = recipes[c.item],
    [yieldCount, fixed, focus, parts] = variants[c.alt];
  const city = c.city === '*' ? special || 'Any city' : c.city;
  const bonus = 118 + (special === city ? 15 : 0) + c.bonus + (c.focus && focus ? 59 : 0);
  const returns = parts.some((x) => x[2]);
  const rate = returns ? (c.rrr == null ? 1 - 100 / bonus : c.rrr / 100) : 0;
  const output = c.n * yieldCount;
  const sale = quote(book, c, graded(c.item, c.quality), output, true, prices);
  const inputs = parts.map(([k, count, canReturn, preserve]) => {
    const item = graded(k, preserve ? c.quality : 1),
      mode = methods[k] || c.buy,
      own = mode === 'own';
    const need = count * c.n,
      used = need * (canReturn ? 1 - rate : 1);
    const start = count + Math.ceil((c.n - 1) * count * (canReturn ? 1 - rate : 1) - 1e-8);
    const q = quote(
      book,
      { ...c, buy: mode, dst: c.src, sell: 'instant' },
      item,
      start,
      own,
      prices,
    );
    return {
      ...q,
      k,
      mode,
      count,
      used,
      canReturn,
      start,
      expense: q.ok ? (q.total * used) / start : null,
    };
  });
  const available = inputs.every((x) => x.ok),
    material = available ? inputs.reduce((s, x) => s + x.expense, 0) : null;
  const initial = available
    ? inputs.reduce((s, x) => s + (x.mode === 'own' ? 0 : x.total), 0)
    : null;
  const station = c.fee == null ? null : c.n * c.fee,
    extra = fixed * c.n + c.haul;
  const cost = material != null && station != null ? material + station + extra : null;
  const upfront = initial != null && station != null ? initial + station + extra : null;
  const profit = cost != null && sale.ok ? sale.total - cost : null;
  const roi = profit != null && cost > 0 ? (profit * 100) / cost : null;
  const grossForGoal = cost == null ? null : cost / ((1 - sale.fee) * output);
  const breakEven = grossForGoal == null ? null : Math.ceil(grossForGoal - 1e-9);
  const goal = grossForGoal == null ? null : Math.ceil(grossForGoal * (1 + c.goal / 100) - 1e-9);
  return {
    sale,
    inputs,
    rate,
    city,
    special,
    output,
    material,
    station,
    extra,
    cost,
    upfront,
    profit,
    roi,
    breakEven,
    goal,
    focus,
    returns,
    yieldCount,
    fixed,
  };
}

export { craftPlan };
