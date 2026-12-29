import { marketId } from './items.js';

const places = {
  7: 'Thetford',
  4002: 'Fort Sterling',
  3008: 'Martlock',
  1002: 'Lymhurst',
  2004: 'Bridgewatch',
  3005: 'Caerleon',
  5003: 'Brecilien',
};
const cities = Object.values(places).sort();
function parseOrder(o, now) {
  if (!o || !/^\d+$/.test(String(o.Id)) || !/^\d+$/.test(String(o.LocationId))) return;
  const city = places[Number(o.LocationId)],
    side = String(o.AuctionType).toLowerCase();
  const p = +o.UnitPriceSilver / 10000,
    q = +o.Amount;
  if (
    !city ||
    !['offer', 'request'].includes(side) ||
    !Number.isSafeInteger(q) ||
    q < 1 ||
    !(p > 0 && Number.isFinite(p))
  )
    return;
  const item = marketId(o);
  if (!item) return;
  const end = Date.parse(o.Expires);
  return {
    key: [city, item, side, o.Id].join('|'),
    city,
    item,
    side,
    p,
    q,
    ts: now,
    end: end > 1e12 ? end : null,
  };
}
function unpack(data, store, now = Date.now()) {
  let messages = 0,
    accepted = 0,
    last;
  for (const line of data.split('\n')) {
    let pkt;
    try {
      pkt = JSON.parse(line);
    } catch {
      continue;
    }
    if (pkt?.topic !== 'marketorders.ingest' || !Array.isArray(pkt.data?.Orders)) continue;
    messages++;
    for (const order of pkt.data.Orders) {
      const r = parseOrder(order, now);
      if (r) {
        store.set(r.key, r);
        accepted++;
        last = r;
      }
    }
  }
  return { messages, accepted, last };
}
function books(store, age, now = Date.now()) {
  const grouped = new Map();
  for (const [key, r] of store) {
    if (now - r.ts > 86400000 || now < r.ts - 60000 || (r.end && r.end <= now)) {
      store.delete(key);
      continue;
    }
    if (now - r.ts > age * 60000) continue;
    const k = [r.city, r.item, r.side].join('|');
    if (!grouped.has(k)) grouped.set(k, []);
    grouped.get(k).push(r);
  }
  for (const rows of grouped.values())
    rows.sort((a, b) => (a.p - b.p) * (a.side === 'offer' ? 1 : -1) || b.ts - a.ts);
  return grouped;
}
function quote(book, cfg, item, qty, selling, manual, compare = false) {
  const post = selling ? cfg.sell === 'list' : cfg.buy === 'order',
    city = selling ? cfg.dst : cfg.src;
  const side = selling ? (post ? 'offer' : 'request') : post ? 'request' : 'offer';
  const fee = selling
    ? ((cfg.premium ? 4 : 8) + (post ? 2.5 * (1 + cfg.relist) : 0)) / 100
    : post
      ? 0.025
      : 0;
  const override = manual[(selling ? 'sell' : 'buy') + item];
  const options = (city === '*' ? cities : [city]).map((c) => {
    const rows = book.get([c, item, side].join('|')) || [];
    let used = 0,
      gross = 0,
      ts = null,
      available = 0;
    for (const row of rows) {
      available += row.q;
      if (used === qty) continue;
      const take = post ? qty : Math.min(qty - used, row.q);
      gross += take * (post ? Math.max(1, row.p + (selling ? -1 : 1)) : row.p);
      used += take;
      ts = Math.min(ts ?? Infinity, row.ts);
    }
    if (override > 0) {
      gross = override * qty;
      used = qty;
      ts = null;
    }
    const ok = used === qty;
    return {
      item,
      qty,
      side,
      post,
      city: override && city === '*' ? 'Manual' : c,
      manual: !!override,
      selling,
      ts,
      available,
      ok,
      fee,
      price: ok ? gross / qty : null,
      gross: ok ? gross : null,
      total: ok ? gross * (1 + (selling ? -fee : fee)) : null,
    };
  });
  options.sort(
    (a, b) =>
      Number(b.ok) - Number(a.ok) ||
      (a.ok ? (a.total - b.total) * (selling ? -1 : 1) : b.available - a.available),
  );
  if (compare) return options;
  const best = options[0];
  if (city === '*' && !best.available && !override) best.city = 'Any city';
  return best;
}

export { cities, parseOrder, unpack, books, quote };
