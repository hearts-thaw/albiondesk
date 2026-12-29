import { craftNames, recipes } from './catalog.js';
import { materials, names, types, id, enchants, grades, graded, craftList } from './items.js';
import { cities, unpack, books, quote } from './market.js';
import { base, factor, plan } from './refining.js';
import { stockRecipe, stockCompare } from './leftovers.js';
import { craftPlan } from './crafting.js';
import { loadDemo } from './demo.js';
const $ = (s) => document.getElementById(s),
  fmt = (n, d = 0) => (n == null ? '—' : n.toLocaleString('en-US', { maximumFractionDigits: d })),
  pct = (n) => (n == null ? '—' : fmt(n, 1) + '%'),
  color = (n) => (n == null ? '' : n >= 0 ? 'good' : 'bad');
const ageLabel = (ts) =>
  !ts
    ? '—'
    : Date.now() - ts < 60000
      ? 'Just now'
      : Math.floor((Date.now() - ts) / 60000) + 'm ago';
const itemLabel = (k) => {
  const [tier, ...parts] = names[k].split(' ');
  return (
    '<span class="item"><span class="kind e' +
    types[k].e +
    '">' +
    tier +
    '</span>' +
    parts.join(' ') +
    '</span>'
  );
};

// Session state and compatibility with earlier saved scans
let tab = 'rank',
  demo = false,
  connected = false,
  packets = 0,
  accepted = 0,
  last = null,
  cacheError = '',
  saved = null,
  manual = {},
  current,
  groups = [],
  ranked = [],
  scanCity = '*',
  scanFamily = -1,
  readyOnly = false;
const savedOrders = new Map(),
  sampleOrders = new Map(),
  storage = 'oredesk.chain.2';

const defaults = () =>
  materials.map(() => ({ src: '*', dst: '*', haul: 0, station: 500, bonus: 0 }));
let cfg = { ...base, src: '*', dst: '*' },
  profiles = defaults(),
  familyFilter = -1;
const useProfile = (f) => Object.assign(cfg, { f }, profiles[f]);
function rememberProfile() {
  const { src, dst, station, haul, bonus } = cfg;
  profiles[cfg.f] = { src, dst, station, haul, bonus };
}

try {
  const old = JSON.parse(localStorage.getItem(storage) || '{}');
  for (const r of old.rows || [])
    if (
      cities.includes(r.city) &&
      Object.hasOwn(names, r.item) &&
      ['offer', 'request'].includes(r.side) &&
      Number.isFinite(r.p) &&
      r.p > 0 &&
      Number.isInteger(r.q) &&
      r.q > 0 &&
      Number.isFinite(r.ts)
    )
      savedOrders.set(r.key, r);
  if (
    old.cfg &&
    Object.keys(base).every((k) => typeof old.cfg[k] === typeof base[k]) &&
    materials[old.cfg.f] &&
    enchants(old.cfg.f, old.cfg.t).includes(old.cfg.e)
  )
    cfg = { ...old.cfg };
  if (
    Array.isArray(old.profiles) &&
    old.profiles.length === 5 &&
    old.profiles.every(
      (m) =>
        m &&
        [m.src, m.dst].every((c) => c === '*' || cities.includes(c)) &&
        [m.station, m.haul].every((n) => Number.isFinite(n) && n >= 0) &&
        [0, 10, 20].includes(m.bonus),
    )
  )
    profiles = old.profiles;
  rememberProfile();
  // Switch legacy city pins to independent automatic market selection once.
  if (old.marketVersion !== 3) {
    profiles.forEach((v) => {
      v.src = '*';
      v.dst = '*';
    });
    useProfile(cfg.f);
  }
} catch {
  cacheError = 'Browser storage is unavailable. Leave this tab open.';
}
function persist() {
  try {
    localStorage.setItem(
      storage,
      JSON.stringify({
        marketVersion: 3,
        cfg: demo ? saved.cfg : cfg,
        profiles: demo ? saved.profiles : profiles,
        rows: [...savedOrders.values()],
      }),
    );
    cacheError = '';
  } catch {
    cacheError = 'Could not save all scans. Clear unused books or allow local storage.';
  }
}

// Refining settings and per-resource market preferences
const opts = (rows) =>
  rows.map(([v, l]) => '<option value="' + v + '">' + l + '</option>').join('');
$('f').innerHTML = opts(materials.map((x, i) => [i, x[2]]));
$('t').innerHTML = opts([2, 3, 4, 5, 6, 7, 8].map((t) => [t, 'Tier ' + t]));
for (const field of ['src', 'dst'])
  $(field).innerHTML = opts([
    ['*', field === 'src' ? 'Auto · Cheapest per input' : 'Auto · Best sale price'],
    ...cities.map((c) => [c, c]),
  ]);
function sync() {
  const es = enchants(cfg.f, cfg.t);
  if (!es.includes(cfg.e)) cfg.e = 0;
  if (cfg.start > cfg.t) cfg.start = 0;
  $('e').innerHTML = opts(es.map((e) => [e, e ? '.' + e : 'Flat']));
  $('e').disabled = es.length === 1;
  $('start').innerHTML = opts([
    [0, 'Cheapest scanned route'],
    ...Array.from({ length: cfg.t - 1 }, (_, i) => [
      i + 2,
      i ? 'Buy T' + (i + 1) + ' · refine from T' + (i + 2) : 'Refine from T2',
    ]),
  ]);
  for (const k in base) $(k).value = k === 'premium' ? (cfg.premium ? 'yes' : 'no') : cfg[k];
}
$('familyFilter').innerHTML = opts([[-1, 'All resources'], ...materials.map((m, i) => [i, m[2]])]);
function globalMode(side) {
  if (profiles.every((p) => p[side] === profiles[0][side])) return profiles[0][side];
  return profiles.every((p, f) => p[side] === materials[f][3]) ? 'bonus' : 'custom';
}
function setMarkets(side, market) {
  if (market === 'custom') {
    syncMarkets();
    editMarkets();
    return;
  }
  if (!['*', 'bonus', ...cities].includes(market)) return;
  for (let f = 0; f < profiles.length; f++) {
    for (const key of side === 'both' ? ['src', 'dst'] : [side])
      profiles[f][key] = market === 'bonus' ? materials[f][3] : market;
  }
  useProfile(cfg.f);
  manual = {};
  sync();
  persist();
  draw(true);
}
const marketControls = [
  ['sourceAll', 'src'],
  ['destAll', 'dst'],
];
for (const [control, side] of marketControls) {
  $(control).innerHTML =
    $(side).innerHTML +
    opts([
      ['bonus', 'Each bonus city'],
      ['custom', 'Custom by resource…'],
    ]);
  $(control).onchange = (ev) => setMarkets(side, ev.target.value);
}
function syncMarkets() {
  for (const [control, side] of marketControls) $(control).value = globalMode(side);
  $('autoMarkets').hidden = globalMode('src') === '*' && globalMode('dst') === '*';
}
$('autoMarkets').onclick = () => setMarkets('both', '*');
function buyCity(r) {
  return [...new Set(r.purchases.map((q) => q.city))].join(' + ');
}
function compareCities(book, r) {
  const quotes = [...r.purchases, r.sale];
  const available = quotes.map((q) =>
    quote(book, { ...cfg, src: '*', dst: '*' }, q.item, q.qty, q.selling, {}, true),
  );
  const seen = cities.filter((c) =>
    available.some((opts) => opts.some((o) => o.city === c && o.available)),
  );
  if (seen.length < 2) return '';
  const rows = quotes
    .map((q, i) => {
      const choices = available[i];
      return (
        '<tr><td>' +
        itemLabel(q.item) +
        '<small>' +
        (q.selling ? 'Sell' : 'Buy') +
        ' · ' +
        fmt(q.qty) +
        ' units</small></td>' +
        seen
          .map((city) => {
            const o = choices.find((v) => v.city === city);
            if (!o.ok)
              return (
                '<td class="muted">' + (o.available ? 'Only ' + fmt(o.available) : '—') + '</td>'
              );
            const chosen = !q.manual && q.city === city;
            const best = o.total === choices[0].total;
            return (
              '<td class="' +
              (chosen ? 'selected' : '') +
              '">' +
              (best ? '<b class="good">' : '') +
              fmt(o.total) +
              (best ? '</b>' : '') +
              '<small>' +
              (chosen ? 'Selected' : best ? 'Best' : '') +
              '</small></td>'
            );
          })
          .join('') +
        '</tr>'
      );
    })
    .join('');
  return panel(
    'Compare scanned cities',
    'Batch totals after market fees. Green shows the lowest input cost or highest sale proceeds before transport.',
    table(['Item', ...seen], rows),
  );
}
function pathLabel(r, f) {
  return (
    '<div class="market-path"><span>Buy</span><b>' +
    buyCity(r) +
    '</b> → <span>Refine</span><b>' +
    materials[f][3] +
    '</b> → <span>Sell</span><b>' +
    r.sale.city +
    '</b></div>'
  );
}
function needsTrip(r, f) {
  const destination = materials[f][3];
  return r.sale.city !== destination || r.purchases.some((q) => q.city !== destination);
}
function missingLabel(r) {
  const q = r.purchases.find((q) => !q.ok) || (!r.sale.ok ? r.sale : null);
  if (!q) return '';
  const detail = q.available
    ? fmt(q.available) + ' / ' + fmt(q.qty) + ' units'
    : 'Need ' + sideLabel(q).toLowerCase();
  return '<small class="route-note">' + detail + ' · ' + names[q.item] + '</small>';
}
function editMarkets() {
  $('marketFields').innerHTML = materials
    .map((m, i) => {
      const field = (k, options) =>
        '<td><select id="p' +
        i +
        k +
        '" aria-label="' +
        m[2] +
        ' ' +
        k +
        '" class="' +
        k +
        '">' +
        options +
        '</select></td>';
      const num = (k, max) =>
        '<td><input required min="0" step="any" type="number" max="' +
        max +
        '" id="p' +
        i +
        k +
        '" aria-label="' +
        m[2] +
        ' ' +
        k +
        '"></td>';
      return (
        '<tr><td><strong>' +
        m[3] +
        '</strong><small>' +
        m[2] +
        '</small></td>' +
        field('src', $('src').innerHTML) +
        field('dst', $('dst').innerHTML) +
        num('station', 100000) +
        num('haul', 10000000000) +
        field('bonus', $('bonus').innerHTML) +
        '</tr>'
      );
    })
    .join('');
  profiles.forEach((v, i) => {
    for (const k of ['src', 'dst', 'station', 'haul', 'bonus']) $('p' + i + k).value = v[k];
  });
  $('markets').showModal();
}
$('marketForm').onsubmit = (ev) => {
  ev.preventDefault();
  profiles = materials.map((m, i) => {
    const val = (k) => $('p' + i + k).value;
    return {
      src: val('src'),
      dst: val('dst'),
      station: +val('station'),
      haul: +val('haul'),
      bonus: +val('bonus'),
    };
  });
  useProfile(cfg.f);
  manual = {};
  sync();
  persist();
  $('markets').close();
  draw(true);
};
$('sameCity').onclick = () =>
  materials.forEach((m, i) => {
    $('p' + i + 'src').value = $('p' + i + 'dst').value = '*';
  });
$('cancelMarkets').onclick = () => $('markets').close();
$('editMarkets').onclick = editMarkets;
$('familyFilter').oninput = () => {
  familyFilter = +$('familyFilter').value;
  draw(true);
};

// Local Data Client feed
function connect() {
  const ws = new WebSocket('ws://localhost:8099/ws');
  ws.onopen = () => {
    connected = true;
    draw();
  };
  ws.onclose = () => {
    connected = false;
    draw();
    setTimeout(connect, 3500);
  };
  ws.onmessage = (e) => {
    if (typeof e.data !== 'string') return;
    const r = unpack(e.data, savedOrders);
    if (!r.messages) return;
    packets += r.messages;
    accepted += r.accepted;
    if (r.last) last = r.last;
    queueDraw();
  };
}
let timer;
function queueDraw() {
  if (!timer)
    timer = setTimeout(() => {
      timer = null;
      draw();
      persist();
    }, 280);
}
function feedStatus() {
  $('status').className = 'pill' + (demo ? ' example' : connected ? ' live' : '');
  $('status').textContent = demo ? 'Demo mode' : connected ? 'Client connected' : 'Client offline';
  $('status').title = connected ? 'Albion Data Client connected' : 'Albion Data Client offline';
  $('diagnostic').textContent =
    'ws://localhost:8099/ws · ' +
    packets +
    ' market messages · ' +
    accepted +
    ' supported order observations this session.';
  $('scanbar').textContent = demo
    ? 'Fictional prices · Your own scans are kept separate'
    : last
      ? 'Last received · ' + names[last.item] + ' in ' + last.city + ' · ' + ageLabel(last.ts)
      : connected
        ? packets
          ? 'Market messages received. Browse a supported item in a city market.'
          : 'Connected. Open market listings in Albion to collect prices.'
        : 'Use your own market scans or enter prices manually.';
  $('demo').classList.toggle('demo-active', demo);
  $('demo').setAttribute('aria-pressed', String(demo));
  $('welcome').hidden = demo || tab !== 'rank' || savedOrders.size > 0 || connected;
  $('scanbar').hidden = !$('welcome').hidden;
  $('demo').hidden = !$('welcome').hidden;
  $('export').hidden = !$('welcome').hidden;
  $('demo').textContent = demo ? 'Exit demo' : 'Try demo';
}

// Shared table and summary components
const table = (heads, rows) =>
  '<div class="scroll"><table><thead><tr>' +
  heads.map((x) => '<th>' + x + '</th>').join('') +
  '</tr></thead><tbody>' +
  rows +
  '</tbody></table></div>';
const panel = (title, desc, body, action = '') =>
  '<section class="panel"><div class="top"><div><h2>' +
  title +
  '</h2>' +
  (desc ? '<p>' + desc + '</p>' : '') +
  '</div>' +
  action +
  '</div>' +
  body +
  '</section>';
const foot = (s) => '<div class="foot">' + s + '</div>';
const stat = (a, b, c = '') =>
  '<div><small>' + a + '</small><strong class="' + c + '">' + b + '</strong></div>';
const metric = (a, b, cls = '') =>
  '<div class="row ' + cls + '"><span>' + a + '</span><strong>' + b + '</strong></div>';
const sideLabel = (q) => (q.side === 'offer' ? 'Sell offers' : 'Buy requests');
function absent(v) {
  return v.purchases
    .filter((a) => !a.ok)
    .map((a) => names[a.item])
    .join(', ');
}
const routeLabel = (t) => (t === 2 ? 'Refine from T2' : 'Buy T' + (t - 1) + ' refined');
const routeShort = (p) => (p.t === 2 ? 'Full chain' : 'Start at T' + p.t);
function marketRow(q) {
  const key = (q.selling ? 'sell' : 'buy') + q.item;
  const state = q.manual
    ? 'Manual'
    : !q.ok
      ? q.available
        ? 'Only ' + fmt(q.available)
        : 'Scan needed'
      : ageLabel(q.ts);
  return (
    '<tr><td>' +
    itemLabel(q.item) +
    '<small>' +
    (q.selling ? 'Sell' : 'Buy') +
    ' · ' +
    (q.post ? 'Order' : 'Instant') +
    '</small></td><td class="left">' +
    q.city +
    '<small>' +
    sideLabel(q) +
    '</small></td><td>' +
    fmt(q.qty) +
    '</td><td><input class="price" type="number" step="any" min="0.01" max="10000000000" aria-label="Price for ' +
    names[q.item] +
    '" data-price="' +
    key +
    '" placeholder="' +
    fmt(q.price, 2) +
    '" value="' +
    (manual[key] || '') +
    '"></td><td><strong>' +
    fmt(q.total) +
    '</strong><small class="' +
    (q.ok ? 'good' : 'warn') +
    '">' +
    state +
    '</small></td></tr>'
  );
}

// Batch planner
function planner(book) {
  const p = (current = plan(book, cfg, manual)),
    s = p.sale,
    missing = p.missing + Number(!s.ok),
    partial = p.variants.some((v) => v.missing),
    nQuotes = p.purchases.length + 1;
  const rates =
    cfg.focus === 'last' && p.steps.length > 1
      ? 'Focus on final step'
      : cfg.focus === 'off'
        ? 'No Focus'
        : 'With Focus';
  const summary = missing
    ? missing + ' of ' + nQuotes + ' prices needed'
    : p.roi >= cfg.goal
      ? 'Target reached'
      : p.profit >= 0
        ? 'Below target'
        : 'Projected loss';
  const title = cfg.f === 4 && cfg.e ? ' · .' + cfg.e + ' rock' : '';
  let html =
    '<div class="hero"><div class="row between"><div><h2>' +
    names[s.item] +
    title +
    '</h2><p>' +
    fmt(p.output) +
    ' units · ' +
    rates +
    '</p>' +
    pathLabel(p, cfg.f) +
    (needsTrip(p, cfg.f) && !cfg.haul
      ? '<div class="travel">Travel required · No hauling cost included</div>'
      : '') +
    '</div><span class="badge">' +
    summary +
    '</span></div><div class="stats">' +
    stat('Projected profit', fmt(p.profit), color(p.profit)) +
    stat('ROI', pct(p.roi), color(p.roi)) +
    stat('Batch cost', fmt(p.cost)) +
    stat('Break-even / unit', fmt(p.breakEven)) +
    '</div><div class="herofooter"><span>' +
    routeShort(p) +
    ' · ' +
    p.steps.length +
    ' refining step' +
    (p.steps.length === 1 ? '' : 's') +
    '</span><span>Sell at <b>' +
    fmt(p.target) +
    '</b> for ' +
    cfg.goal +
    '% ROI</span></div></div>';
  html += panel(
    'Market prices',
    'Scan these listings in game or type a unit price. Clear a typed price to resume live updates.',
    table(
      [
        'Item',
        '<span style="float:left">Market to scan</span>',
        'Units',
        'Unit price',
        'After fees',
      ],
      [...p.purchases, s].map(marketRow).join(''),
    ) +
      foot(
        (cfg.buy === 'order'
          ? 'Buy orders bid 1 above the best request. '
          : 'Instant purchases use full scanned depth. ') +
          (cfg.sell === 'list'
            ? 'Sell orders undercut the lowest offer by 1. Fills are estimates.'
            : 'Instant sales use available buy requests.') +
          (cfg.src === '*' || cfg.dst === '*'
            ? ' Check hauling costs for the selected cities.'
            : ''),
      ),
    Object.keys(manual).length ? '<button id="clearManual">Clear typed prices</button>' : '',
  );
  html += compareCities(book, p);
  html += panel(
    'Refining steps',
    'Work from top to bottom. Reuse returns after each pass.',
    table(
      ['Output', 'Crafts', 'Raw needed', 'Lower tier', 'Return', 'Station fee'],
      p.steps
        .map(
          (st) =>
            '<tr><td>' +
            itemLabel(st.item) +
            '</td><td>' +
            fmt(st.crafts) +
            '</td><td>' +
            fmt(st.ore) +
            '</td><td>' +
            fmt(st.lower) +
            '</td><td>' +
            pct(st.rate) +
            '</td><td>' +
            fmt(st.fee, 2) +
            '</td></tr>',
        )
        .join(''),
    ) +
      foot(
        'Quantities include enough material to start the last craft at average returns. Actual returns vary. Leftovers have no resale credit.' +
          (cfg.n !== p.output ? ' Rounded up to whole stone batches.' : ''),
      ),
  );
  if (p.variants.length > 1)
    html += panel(
      'Buy or refine?',
      partial
        ? 'Some routes need more scans. Select one to see its missing inputs.'
        : 'Each route produces the same output.',
      table(
        ['Route', 'Cost', 'Profit', 'ROI', ''],
        p.variants
          .map(
            (v) =>
              '<tr class="' +
              (v.t === p.t ? 'selected' : '') +
              '"><td>' +
              routeLabel(v.t) +
              (v.missing ? '<small>' + absent(v) + '</small>' : '') +
              '</td><td>' +
              (v.missing ? v.missing + ' missing' : fmt(v.cost)) +
              '</td><td class="' +
              color(v.profit) +
              '">' +
              fmt(v.profit) +
              '</td><td>' +
              pct(v.roi) +
              '</td><td><button class="compact" data-route="' +
              v.t +
              '">' +
              (v.t === p.t ? 'Selected' : 'View') +
              '</button></td></tr>',
          )
          .join(''),
      ),
    );
  const inputGross = p.missing ? null : p.purchases.reduce((v, q) => v + q.gross, 0);
  html += panel(
    'Silver breakdown',
    '',
    '<div class="pad money" style="padding-top:0"><div><h3>Production</h3>' +
      metric('Inputs', fmt(inputGross, 2)) +
      metric('Buy order setup', fmt(p.missing ? null : p.materialsCost - inputGross, 2)) +
      metric('Station fees', fmt(p.station, 2)) +
      metric('Hauling', fmt(cfg.haul)) +
      metric('Batch cost', fmt(p.cost, 2), 'total') +
      '</div><div><h3>Sale</h3>' +
      metric('Gross sale', fmt(s.gross, 2)) +
      metric(
        'Listing & updates',
        fmt(s.ok ? s.gross * (cfg.sell === 'list' ? 0.025 * (1 + cfg.relist) : 0) : null, 2),
      ) +
      metric('Sales tax', fmt(s.ok ? s.gross * (cfg.premium ? 0.04 : 0.08) : null, 2)) +
      metric('Net proceeds', fmt(s.total, 2)) +
      metric('Profit', fmt(p.profit, 2), 'total ' + color(p.profit)) +
      '</div></div>',
  );
  return html;
}

// Ranked recipes and market scans
function opportunities(book) {
  ranked = [];
  for (let f = 0; f < materials.length; f++) {
    if (familyFilter !== -1 && familyFilter !== f) continue;
    for (let t = 2; t <= 8; t++)
      for (const e of enchants(f, t)) {
        const p = plan(book, { ...cfg, ...profiles[f], f, t, e, start: 0 });
        ranked.push({ ...p, f, tier: t, ench: e });
      }
  }
  ranked.sort(
    (a, b) =>
      (b.profit ?? -Infinity) - (a.profit ?? -Infinity) ||
      a.missing + Number(!a.sale.ok) - b.missing - Number(!b.sale.ok) ||
      a.tier - b.tier ||
      a.ench - b.ench ||
      a.f - b.f,
  );
  const count = ranked.filter((r) => r.profit != null).length;
  const rows = ranked
    .map((r, i) => {
      if (readyOnly && (r.roi == null || r.roi < cfg.goal)) return '';
      const src = id(r.f, r.tier, r.ench, 0);
      return (
        '<tr><td>' +
        itemLabel(r.sale.item) +
        '<small>' +
        names[src].split(' ').slice(1).join(' ') +
        (r.f === 4 && r.ench ? ' .' + r.ench : '') +
        ' · ' +
        routeShort(r) +
        '</small>' +
        missingLabel(r) +
        '</td><td><small>Buy · ' +
        buyCity(r) +
        '</small><b>Refine · ' +
        materials[r.f][3] +
        '</b><small>Sell · ' +
        r.sale.city +
        '</small></td><td>' +
        fmt(r.cost) +
        '</td><td>' +
        fmt(r.breakEven) +
        '</td><td>' +
        fmt(r.sale.price, 2) +
        '</td><td class="' +
        color(r.profit) +
        '"><b>' +
        fmt(r.profit) +
        '</b></td><td class="' +
        color(r.roi) +
        '">' +
        pct(r.roi) +
        '</td><td><button class="compact" data-rank="' +
        i +
        '">' +
        (r.profit == null ? 'Scan list' : 'Open') +
        '</button></td></tr>'
      );
    })
    .join('');
  const title = familyFilter < 0 ? 'All resources' : materials[familyFilter][2];
  const hasPins = ranked.some((r) => profiles[r.f].src !== '*' || profiles[r.f].dst !== '*');
  const suggestion =
    !count && book.size && hasPins
      ? '<div class="msg">No complete quotes with the current market filters. <button class="compact" data-auto="yes">Compare all cities</button></div>'
      : '';
  const desc = count
    ? 'Ranked by batch profit. Open a row to compare prices by city and check your hauling cost.'
    : 'Scan the missing orders in the buy and sell markets. The refining city supplies the return bonus.';
  return (
    suggestion +
    '<div class="ranked">' +
    panel(
      title + ' · ' + count + ' of ' + ranked.length + ' priced',
      desc,
      rows
        ? table(['Output', 'Route', 'Cost', 'Break-even', 'Sell / unit', 'Profit', 'ROI', ''], rows)
        : '<div class="empty">No priced routes meet your target.</div>',
      '<label class="inline"><input type="checkbox" id="only" ' +
        (readyOnly ? 'checked' : '') +
        '> ROI ≥ ' +
        cfg.goal +
        '%</label>',
    ) +
    '</div>'
  );
}
function scans(book) {
  groups = [...book.values()]
    .filter(
      ([r]) =>
        (scanCity === '*' || scanCity === r.city) &&
        (scanFamily === -1 || types[r.item].f === scanFamily),
    )
    .sort(([a], [b]) => b.ts - a.ts);
  const rows = groups
    .map((rows, i) => {
      const r = rows[0];
      return (
        '<tr><td>' +
        itemLabel(r.item) +
        '</td><td>' +
        r.city +
        '</td><td>' +
        sideLabel(r) +
        '</td><td>' +
        fmt(r.p, 2) +
        '</td><td>' +
        fmt(rows.reduce((a, b) => a + b.q, 0)) +
        '</td><td>' +
        ageLabel(r.ts) +
        '</td><td><button class="compact" data-remove="' +
        i +
        '">Clear</button></td></tr>'
      );
    })
    .join('');
  const filters =
    '<div class="actions">' +
    (scanCity !== '*'
      ? '<button data-source="' +
        scanCity +
        '">Buy here</button><button data-dest="' +
        scanCity +
        '">Sell here</button>'
      : '') +
    '<select id="scanCity"  aria-label="Market"><option value="*">All cities</option>' +
    opts(cities.map((c) => [c, c])) +
    '</select><select id="scanFamily" aria-label="Material"><option value="-1">All items</option><option value="5">Crafting items</option>' +
    opts(materials.map((m, i) => [i, m[2]])) +
    '</select><button id="wipe">Clear all scans</button></div>';
  return panel(
    'Order books · ' + groups.length,
    'Scans up to ' +
      cfg.age +
      ' minutes old. Clear a row before rescanning to remove filled orders.',
    rows
      ? table(['Item', 'City', 'Side', 'Best price', 'Units seen', 'Price age', ''], rows)
      : '<div class="empty"><h2>No matching scans</h2>Load an item listing in Albion or adjust your filters.<br><button id="setupEmpty">Connection setup</button></div>',
    filters,
  );
}

// Leftovers comparison
let stock = null,
  stockManual = {},
  stockRows = [],
  stockResult = null,
  stockSaved = null;
const stockIds = [
  'stockF',
  'stockT',
  'stockE',
  'stockSrc',
  'stockDst',
  'stockStation',
  'stockHaul',
  'stockAccount',
  'stockFocus',
  'stockBonus',
  'stockAge',
  'qtyRaw',
  'qtyLower',
];
$('stockF').innerHTML = $('f').innerHTML;
$('stockT').innerHTML = $('t').innerHTML;
$('stockAge').innerHTML = $('age').innerHTML;
for (const field of ['stockSrc', 'stockDst'])
  $(field).innerHTML = opts([
    ['*', field === 'stockSrc' ? 'Auto · Best bid per input' : 'Auto · Best bid'],
    ...cities.map((c) => [c, c]),
  ]);
function stockInit(example = false) {
  const f = example ? 0 : familyFilter >= 0 ? familyFilter : cfg.f;
  const t = example ? 5 : cfg.t,
    e = example ? 1 : cfg.e;
  stock = {
    ...cfg,
    f,
    t,
    e,
    src: '*',
    dst: '*',
    station: example ? 380 : profiles[f].station,
    haul: 0,
    focus: 'off',
    bonus: example ? 0 : profiles[f].bonus,
    premium: example ? true : cfg.premium,
  };
  stockManual = {};
  $('qtyRaw').value = example ? '240' : '';
  $('qtyLower').value = example ? '307' : '';
  stockSync();
}
function stockSync() {
  const es = enchants(stock.f, stock.t);
  if (!es.includes(stock.e)) stock.e = 0;
  $('stockE').innerHTML = opts(es.map((e) => [e, e ? '.' + e : 'Flat']));
  $('stockE').disabled = es.length === 1;
  for (const [key, value] of Object.entries({
    stockF: stock.f,
    stockT: stock.t,
    stockE: stock.e,
    stockSrc: stock.src,
    stockDst: stock.dst,
    stockStation: stock.station,
    stockHaul: stock.haul,
    stockAccount: stock.premium ? 'yes' : 'no',
    stockFocus: stock.focus,
    stockBonus: stock.bonus,
    stockAge: stock.age,
  }))
    $(key).value = value;
  const r = stockRecipe(stock.f, stock.t, stock.e);
  $('rawTitle').textContent = names[r.raw];
  $('lowerTitle').textContent = names[r.lower] || '';
  $('lowerField').hidden = !r.lower;
  $('qtyLower').disabled = !r.lower;
  if (!r.lower) $('qtyLower').value = '';
  $('stockCity').textContent = materials[stock.f][3];
}
function clearStock() {
  stockManual = {};
  $('qtyRaw').value = $('qtyLower').value = '';
}
function stockSetRecipe(f, t, e) {
  if (stock.f !== f) {
    stock.station = profiles[f].station;
    stock.bonus = profiles[f].bonus;
  }
  Object.assign(stock, { f, t, e });
  clearStock();
  stockSync();
  draw(true);
}
$('stockSettings').addEventListener('input', (ev) => {
  const el = ev.target;
  if (!el.validity.valid) {
    draw(true);
    return;
  }
  if (['stockF', 'stockT', 'stockE'].includes(el.id)) {
    stockSetRecipe(+$('stockF').value, +$('stockT').value, +$('stockE').value);
    return;
  }
  if (el.id === 'stockSrc' || el.id === 'stockDst') stockManual = {};
  Object.assign(stock, {
    src: $('stockSrc').value,
    dst: $('stockDst').value,
    station: +$('stockStation').value,
    haul: +$('stockHaul').value,
    focus: $('stockFocus').value,
    premium: $('stockAccount').value === 'yes',
    bonus: +$('stockBonus').value,
    age: +$('stockAge').value,
  });
  draw(true);
});
$('clearStock').onclick = () => {
  clearStock();
  draw(true);
};
const stockNum = (k) => ($(k).value === '' ? null : Number($(k).value));
const signed = (v, d = 2) => (v == null ? '—' : (v > 0 ? '+' : '') + fmt(v, d));
const verdict = (v) =>
  v == null
    ? 'Missing prices'
    : Math.abs(v) < 0.005
      ? 'Break even'
      : v > 0
        ? 'Refine'
        : 'Sell materials';
function stockHero(p) {
  const a = p.validBatch ? 'batch' : 'unit';
  const missing = p.quotes.filter((q) => !q.ok);
  const recommendation = p.missing
    ? 'Enter both amounts'
    : p.batch && !p.validBatch
      ? 'Too few materials'
      : verdict(p.difference);
  const label = p.batch
    ? p.validBatch
      ? '≈ ' + fmt(p.volume, 2) + ' output units'
      : 'Waiting for quantities'
    : 'Per finished unit';
  const raw = names[p.raw],
    low = names[p.lower];
  let note;
  if (p.missing) note = 'Fill in both quantities, or leave both blank for a per-unit comparison.';
  else if (p.batch && !p.validBatch)
    note =
      'One craft requires ' +
      p.rawUnits +
      ' × ' +
      raw +
      (low ? ' and ' + p.lowerUnits + ' × ' + low : '') +
      '.';
  else if (missing.length)
    note =
      'Need buy requests for ' +
      missing
        .map((q) => names[q.item] + (q.available ? ' (' + fmt(q.available) + ' units seen)' : ''))
        .join(', ') +
      '. Scan more listings or enter prices below.';
  else if (p.validBatch)
    note =
      'Compare ' +
      fmt(p.rawUsed) +
      ' × ' +
      raw +
      (low ? ' and ' + fmt(p.lowerUsed) + ' × ' + low : '') +
      '. ' +
      (p.qtyRaw > p.rawUsed || p.qtyLower > p.lowerUsed
        ? 'Excluded surplus: ' +
          [
            p.qtyRaw > p.rawUsed ? fmt(p.qtyRaw - p.rawUsed) + ' × ' + raw : '',
            p.qtyLower > p.lowerUsed ? fmt(p.qtyLower - p.lowerUsed) + ' × ' + low : '',
          ]
            .filter(Boolean)
            .join(', ') +
          '.'
        : 'No unmatched inputs.');
  else
    note =
      'Top bids only. Enter quantities to check market depth' +
      (stock.haul ? ' and include extra hauling' : '') +
      '.';
  return (
    '<div class="hero stockHero"><div class="row between"><div><h2>' +
    names[p.out] +
    (stock.f === 4 && stock.e ? ' from .' + stock.e + ' rock' : '') +
    '</h2><p>' +
    label +
    ' · ' +
    materials[stock.f][3] +
    ' · ' +
    (stock.focus === 'off' ? 'No Focus' : 'With Focus') +
    '</p></div><span id="stockVerdict" class="badge ' +
    (p.difference == null ? '' : p.difference > 0 ? 'pos' : p.difference < 0 ? 'neg' : '') +
    '">' +
    recommendation +
    '</span></div><div class="stats">' +
    stat('Sell materials', fmt(p.sellNow, 2)) +
    stat('Refine & sell', fmt(p.refine, 2)) +
    stat('Gain / unit', signed(p.delta), color(p.delta)) +
    stat('Batch gain', p.validBatch ? signed(p.difference) : '—', color(p.difference)) +
    '</div><div class="herofooter">' +
    note +
    '</div></div>'
  );
}
function stockBids(p) {
  const rows = p.quotes
    .map((q) => {
      const label = q === p.s ? 'Finished output' : q === p.r ? 'Raw material' : 'Lower tier';
      return (
        '<tr class="stock-row"><td>' +
        itemLabel(q.item) +
        '<small>' +
        label +
        '</small></td><td>' +
        q.city +
        '<small>' +
        (q.manual
          ? 'Manual price'
          : q.ok
            ? ageLabel(q.ts)
            : q.available
              ? 'Only ' + fmt(q.available)
              : 'Scan needed') +
        '</small></td><td>' +
        (p.validBatch ? fmt(q.qty, 2) : '—') +
        '</td><td><input type="number" step="any" min="0.0001" max="10000000000" class="price" aria-label="Bid for ' +
        names[q.item] +
        '" data-bid="' +
        q.item +
        '" value="' +
        (stockManual[q.item] || '') +
        '" placeholder="' +
        fmt(q.price, 2) +
        '"></td></tr>'
      );
    })
    .join('');
  const manual = p.quotes.some((q) => q.manual);
  return panel(
    'Buy requests',
    p.validBatch
      ? 'Average bids for this batch. Type a price to override a scan.'
      : 'Highest instant-sale bids. Type a price to override a scan.',
    table(['Item', '<span style="float:left">Market</span>', 'Units', 'Silver / unit'], rows) +
      foot(
        manual
          ? 'Manual prices assume the whole quantity sells. Clear them to restore scanned bids.'
          : 'Open buy requests in Albion for each item. Sell offers and price charts are ignored.',
      ),
    '<button id="clearBids" class="compact">Use scans</button>',
  );
}
function stockMath(p) {
  const tax = stock.premium ? 4 : 8;
  const r = p.r,
    l = p.l,
    s = p.s;
  const formula =
    '(' +
    fmt(s.price, 4) +
    ' − (' +
    p.rawUnits +
    ' × ' +
    fmt(r.price, 4) +
    (l ? ' + ' + p.lowerUnits + ' × ' + fmt(l.price, 4) : '') +
    ') ÷ ' +
    p.mult +
    (p.units > 1 ? ' ÷ ' + p.units : '') +
    ') × ' +
    p.keep +
    ' − ' +
    fmt(p.fee, 4) +
    (p.haul ? ' − ' + fmt(p.haul, 2) + ' ÷ ' + fmt(p.volume, 2) : '') +
    ' = ' +
    signed(p.delta, 2);
  const gross = p.sellNow == null ? null : p.sellNow / p.keep;
  const enough = p.validBatch || !p.batch;
  const sale = enough ? s.gross : null;
  return panel(
    'Calculation',
    p.validBatch ? 'Estimated batch totals in silver' : 'Silver per finished unit',
    '<div class="pad money" style="padding-top:0"><div><h3>Sell materials now</h3>' +
      metric('Gross bids', fmt(gross, 2)) +
      metric('Sales tax · ' + tax + '%', fmt(gross == null ? null : (gross * tax) / 100, 2)) +
      metric('Net proceeds', fmt(p.sellNow, 2), 'total') +
      '</div><div><h3>Refine and sell</h3>' +
      metric('Gross bids', fmt(sale, 2)) +
      metric('Sales tax · ' + tax + '%', fmt(sale == null ? null : (sale * tax) / 100, 2)) +
      metric('Station fee', fmt(enough ? p.station : null, 2)) +
      metric('Extra hauling', fmt(p.haul, 2)) +
      metric('Net proceeds', fmt(p.refine, 2), 'total') +
      '</div></div><div class="stockExplain"><b>Gain per unit</b> &nbsp; ' +
      (p.delta == null ? 'Waiting for complete quotes and quantities' : formula) +
      '<p>Return ' +
      pct(p.rate * 100) +
      ' · Multiplier ' +
      p.mult +
      ' · Station ' +
      fmt(p.fee, 4) +
      ' per unit' +
      (p.threshold !== null ? ' · Break-even output bid ' + fmt(p.threshold, 2) : '') +
      '</p></div>' +
      foot(
        'Assumes average returns are reused. Fractional output is an estimate. Small batches can yield less. Focus assumes enough for every craft and has no assigned silver cost.',
      ),
  );
}
function stockOverview(book) {
  stockRows = [];
  for (let t = 2; t <= 8; t++)
    for (const e of enchants(stock.f, t)) {
      const r = stockCompare(book, { ...stock, t, e, haul: 0 });
      stockRows.push({ ...r, t, e });
    }
  stockRows.sort(
    (a, b) => (b.delta ?? -Infinity) - (a.delta ?? -Infinity) || a.t - b.t || a.e - b.e,
  );
  const rows = stockRows
    .map(
      (r) =>
        '<tr' +
        (r.t === stock.t && r.e === stock.e ? ' class="selected"' : '') +
        '><td>' +
        itemLabel(r.raw) +
        '</td><td>' +
        fmt(r.r.price, 2) +
        '</td><td>' +
        fmt(r.l?.price, 2) +
        '</td><td>' +
        fmt(r.s.price, 2) +
        '</td><td class="' +
        color(r.delta) +
        '"><b>' +
        signed(r.delta) +
        '</b></td><td><button class="compact" data-compare="' +
        r.t +
        '.' +
        r.e +
        '">' +
        (r.delta == null ? 'Check' : verdict(r.delta)) +
        '</button></td></tr>',
    )
    .join('');
  return (
    '<div class="stockList">' +
    panel(
      materials[stock.f][2] + ' · Compare tiers',
      'Scanned top bids only, before hauling. Select a row to check a different recipe.',
      table(['Raw material', 'Raw bid', 'Lower bid', 'Output bid', 'Gain / unit', ''], rows),
    ) +
    '</div>'
  );
}
function stockDraw(book, editing = false) {
  $('stockRate').textContent = pct(100 - 10000 / factor(stock, stock.t)) + ' return';
  const controls = [...document.querySelectorAll('#stockSettings input')];
  const bad = controls.some((el) => !el.validity.valid);
  if (bad) {
    $('results').innerHTML =
      '<div class="panel empty">Check the highlighted quantity or fee.</div>';
    $('export').disabled = true;
    return;
  }
  const p = (stockResult = stockCompare(
    book,
    stock,
    stockNum('qtyRaw'),
    stockNum('qtyLower'),
    stockManual,
  ));
  $('export').disabled = p.difference == null;
  if (editing) {
    $('stockTop').innerHTML = stockHero(p);
    $('stockDetails').innerHTML = stockMath(p);
    return;
  }
  const y = document.querySelector('.stockList .scroll')?.scrollTop || 0;
  $('results').innerHTML =
    '<div class="stockResult"><div id="stockTop">' +
    stockHero(p) +
    '</div>' +
    stockBids(p) +
    '<div id="stockDetails">' +
    stockMath(p) +
    '</div>' +
    stockOverview(book) +
    '</div>';
  document.querySelector('.stockList .scroll').scrollTop = y;
}
$('results').addEventListener('input', (ev) => {
  const el = ev.target;
  if (!el.dataset.bid) return;
  const invalid = [...document.querySelectorAll('[data-bid]')].some((x) => !x.validity.valid);
  if (!el.validity.valid || !el.value) delete stockManual[el.dataset.bid];
  else stockManual[el.dataset.bid] = +el.value;
  if (invalid) {
    $('stockTop').innerHTML =
      '<div class="msg">Enter a positive price or clear the field for live scans.</div>';
    $('stockDetails').innerHTML = '';
    $('export').disabled = true;
    return;
  }
  stockDraw(books(demo ? sampleOrders : savedOrders, stock.age), true);
});
$('results').addEventListener('focusout', (ev) => {
  if (ev.target.dataset.bid)
    setTimeout(() => {
      if (tab === 'stock' && !document.activeElement?.dataset.bid) draw();
    }, 120);
});
$('results').addEventListener('keydown', (ev) => {
  if (ev.target.dataset.bid && ev.key === 'Enter') ev.target.blur();
});
$('results').addEventListener('click', (ev) => {
  const el = ev.target.closest('button');
  if (!el) return;
  if (el.id === 'clearBids') {
    stockManual = {};
    draw(true);
  }
  if (el.dataset.compare) {
    const [t, e] = el.dataset.compare.split('.').map(Number);
    if (t !== stock.t || e !== stock.e) stockSetRecipe(stock.f, t, e);
    window.scrollTo(0, 0);
  }
});
function stockCSV() {
  const p = stockResult;
  return [
    ['Instant sale comparison', p.validBatch ? 'Batch' : 'Per unit'],
    ['Recipe', names[p.out]],
    ['Refining city', materials[stock.f][3]],
    ['Return %', p.rate * 100],
    ['Focus', stock.focus],
    ['Sales tax %', 100 * (1 - p.keep)],
    ['Station rate', stock.station],
    ['Station fee', p.station],
    ['Extra hauling', p.haul],
    [],
    ['Item', 'City', 'Units compared', 'Bid per unit', 'Net after tax', 'Source'],
    ...p.quotes.map((q) => [
      names[q.item],
      q.city,
      q.qty,
      q.price,
      q.total,
      q.manual ? 'Manual' : new Date(q.ts).toISOString(),
    ]),
    [],
    ['Raw on hand', p.qtyRaw],
    ['Lower tier on hand', p.qtyLower],
    ['Estimated output', p.volume],
    ['Sell inputs', p.sellNow],
    ['Refine and sell', p.refine],
    ['Gain per unit', p.delta],
    ['Batch gain', p.validBatch ? p.difference : null],
    ['Break-even output bid', p.threshold],
    ['Decision', verdict(p.difference)],
  ];
}

// Crafting calculator
const craftModes = [
  ['instant', 'Buy now'],
  ['order', 'Buy order'],
  ['own', 'Owned'],
];
const familyOf = (k) => craftList.findIndex((r) => r.options.some((x) => x.k === k));
const cGroups = [...new Set(craftList.map((x) => x.group))].sort();
$('cGroup').innerHTML = opts([['', 'All categories'], ...cGroups.map((g) => [g, g])]);
$('cGrade').innerHTML = opts(grades.slice(1).map((g, i) => [i + 1, g]));
$('cBuy').innerHTML = opts(craftModes);
$('cAge').innerHTML = $('age').innerHTML;
$('cSearch').placeholder = 'Search ' + craftList.length + ' items';
for (const [id, title] of [
  ['cCity', 'Auto · Bonus city'],
  ['cSrc', 'Auto · Best per ingredient'],
  ['cDst', 'Auto · Best sale'],
])
  $(id).innerHTML = opts([['*', title], ...cities.map((c) => [c, c])]);
let craft = null,
  craftSaved = null,
  cPlan = null,
  cPrices = {},
  cMethods = {},
  cMatches = [],
  cPicks = [];
function craftStart(example) {
  craft = {
    ...base,
    n: example ? 5 : 1,
    item: example ? 'T5_2H_AXE_AVALON@4' : 'T4_MAIN_SWORD',
    alt: 0,
    quality: 1,
    city: '*',
    focus: false,
    rrr: null,
    fee: example ? 3500 : null,
    premium: example ? true : cfg.premium,
    age: cfg.age,
    goal: cfg.goal,
  };
  cPrices = {};
  cMethods = {};
  $('cSearch').value = $('cGroup').value = '';
  craftSync();
}
function craftFilter() {
  const search = $('cSearch').value.trim().toLowerCase(),
    group = $('cGroup').value;
  cMatches = [];
  craftList.forEach((v, i) => {
    if ((!group || v.group === group) && v.name.toLowerCase().includes(search)) cMatches.push(i);
  });
  if (search)
    cMatches.sort(
      (i, j) =>
        Number(craftList[j].name.toLowerCase() === search) -
        Number(craftList[i].name.toLowerCase() === search),
    );
  $('cItem').innerHTML = cMatches.length
    ? opts(cMatches.map((i) => [i, craftList[i].name]))
    : '<option>No matching items</option>';
  $('cItem').disabled = !cMatches.length;
}
function craftSync() {
  craftFilter();
  const c = craft,
    [group, special, grade, variants] = recipes[c.item],
    i = familyOf(c.item),
    family = craftList[i],
    { t, e } = types[c.item];
  const choices = family.options.filter((x) => x.t === t);
  $('cTier').innerHTML = opts(
    [...new Set(family.options.map((x) => x.t))].sort().map((t) => [t, 'Tier ' + t]),
  );
  $('cEnch').innerHTML = opts(choices.map((x) => [x.e, x.e ? '.' + x.e : 'Flat']));
  const different = variants[0][3].findIndex((v, i) => variants.some((w) => w[3][i]?.[0] !== v[0]));
  $('cAlt').innerHTML = opts(
    variants.map((v, i) => [i, craftNames[(v[3][different] || v[3].at(-1))[0]]]),
  );
  $('cAltWrap').hidden = variants.length < 2;
  $('cGrade').disabled = !grade;
  $('cEnch').disabled = choices.length === 1;
  $('cTier').disabled = $('cItem').disabled || $('cTier').options.length === 1;
  if (!grade) c.quality = 1;
  const vals = {
    cItem: i,
    cTier: t,
    cEnch: e,
    cAlt: c.alt,
    cGrade: c.quality,
    cN: c.n,
    cCity: c.city,
    cFee: c.fee,
    cHaul: c.haul,
    cBuy: c.buy,
    cSell: c.sell,
    cSrc: c.src,
    cDst: c.dst,
    cFocus: c.focus ? 'on' : 'off',
    cAccount: c.premium ? 'yes' : 'no',
    cRR: c.rrr,
    cRelist: c.relist,
    cGoal: c.goal,
    cAge: c.age,
    cBonus: c.bonus,
  };
  for (const [key, value] of Object.entries(vals)) $(key).value = value ?? '';
}
function craftPick(k, alt = 0) {
  if (k !== craft.item || alt !== craft.alt) {
    if (k !== craft.item) {
      craft.fee = null;
      craft.rrr = null;
      craft.bonus = 0;
    }
    craft.item = k;
    craft.alt = alt;
    cPrices = {};
    cMethods = {};
  }
  craftSync();
  draw(true);
}
function pickFamily(i, t, e) {
  const list = craftList[i].options;
  const tier = list.some((x) => x.t === t)
    ? t
    : list.reduce((a, b) => (Math.abs(a.t - t) <= Math.abs(b.t - t) ? a : b)).t;
  const choice = list.find((x) => x.t === tier && x.e === e) || list.find((x) => x.t === tier);
  craftPick(choice.k);
}
$('cReset').onclick = () => {
  craftStart(demo);
  draw(true);
};
$('craftSettings').addEventListener('input', (ev) => {
  const el = ev.target,
    id = el.id,
    c = craft;
  if (id === 'cSearch' || id === 'cGroup') {
    if (id === 'cGroup') $('cSearch').value = '';
    if (id === 'cSearch' && el.value) $('cGroup').value = '';
    craftFilter();
    if (!cMatches.length) {
      $('cRate').textContent = '';
      $('cPlace').textContent = 'No item selected';
      draw(true);
      return;
    }
    const index = familyOf(c.item);
    const selected =
      cMatches.includes(index) &&
      (!el.value || craftList[cMatches[0]].name.toLowerCase() !== el.value.trim().toLowerCase())
        ? index
        : cMatches[0];
    return pickFamily(selected, types[c.item].t, types[c.item].e);
  }
  if (!cMatches.length) {
    craftSync();
    draw(true);
    return;
  }
  if (['cItem', 'cTier', 'cEnch'].includes(id))
    return pickFamily(+$('cItem').value, +$('cTier').value, +$('cEnch').value);
  if (id === 'cAlt') return craftPick(c.item, +el.value);
  if (id === 'cBuy') cMethods = {};
  if (cPlan) {
    if (['cGrade', 'cSell', 'cDst'].includes(id)) delete cPrices[craftPriceKey(cPlan.sale)];
    if (['cBuy', 'cSrc'].includes(id))
      for (const q of cPlan.inputs) delete cPrices[craftPriceKey(q)];
  }
  if (id === 'cCity') $('cFee').value = '';
  const get = (k) => $(k).value,
    num = (k) => +get(k),
    optional = (k) => (get(k) === '' ? null : num(k));
  Object.assign(c, {
    quality: num('cGrade'),
    n: num('cN'),
    city: get('cCity'),
    fee: optional('cFee'),
    haul: num('cHaul'),
    buy: get('cBuy'),
    sell: get('cSell'),
    src: get('cSrc'),
    dst: get('cDst'),
    premium: get('cAccount') === 'yes',
    focus: get('cFocus') === 'on',
    bonus: num('cBonus'),
    rrr: optional('cRR'),
    relist: num('cRelist'),
    goal: num('cGoal'),
    age: num('cAge'),
  });
  draw(true);
});
const craftVerdict = (p) =>
  p.profit == null
    ? p.inputs.some((q) => !q.ok) || !p.sale.ok
      ? 'Missing prices'
      : 'Enter fee'
    : p.profit < -0.005
      ? p.inputs.every((x) => x.mode === 'own')
        ? 'Sell materials'
        : 'Loss'
      : p.profit < 0.005
        ? 'Break even'
        : p.roi >= craft.goal
          ? 'Target reached'
          : 'Profitable';
function craftTop(p) {
  const c = craft,
    owned = p.inputs.every((x) => x.mode === 'own');
  const net = p.profit == null ? '—' : signed(p.profit, 2);
  const desc =
    fmt(c.n) +
    ' craft' +
    (c.n === 1 ? '' : 's') +
    ' × ' +
    p.yieldCount +
    ' = ' +
    fmt(p.output) +
    ' units · ' +
    p.city +
    ' · ' +
    pct(p.rate * 100) +
    ' return';
  const prompt =
    c.fee == null
      ? 'Enter the station fee per craft.'
      : p.goal == null
        ? 'Complete the material prices.'
        : 'Sell at ' + fmt(p.goal) + ' for ' + fmt(c.goal, 1) + '% ROI';
  return (
    '<div class="hero stockHero"><div class="row between"><div><h2>' +
    names[p.sale.item] +
    '</h2><p>' +
    desc +
    '</p></div><span class="badge ' +
    (p.profit == null ? '' : p.profit < 0 ? 'neg' : 'pos') +
    '" id="cVerdict">' +
    craftVerdict(p) +
    '</span></div><div class="stats">' +
    stat(owned ? 'Gain over selling inputs' : 'Batch profit', net, color(p.profit)) +
    stat('ROI', pct(p.roi)) +
    stat('Cost / unit', fmt(p.cost == null ? null : p.cost / p.output, 2)) +
    stat('Break-even / unit', fmt(p.breakEven)) +
    '</div><div class="herofooter"><span>Profit / unit &nbsp; <b>' +
    signed(p.profit == null ? null : p.profit / p.output, 2) +
    '</b></span><span>' +
    prompt +
    '</span></div></div>'
  );
}
const craftPriceKey = (q) => (q.selling ? 'sell' : 'buy') + q.item;
function craftRows(p) {
  const rows = [...p.inputs, p.sale]
    .map((q) => {
      const output = q === p.sale,
        key = craftPriceKey(q);
      const action = output
        ? q.post
          ? 'Sell order'
          : 'Sell now'
        : '<select data-method="' +
          q.k +
          '" aria-label="Source for ' +
          names[q.item] +
          '">' +
          opts(craftModes) +
          '</select>';
      const market = q.manual
        ? 'Manual price'
        : sideLabel(q) +
          ' · ' +
          (q.ok ? ageLabel(q.ts) : q.available ? 'only ' + fmt(q.available) : 'scan needed');
      const label = output
        ? 'Finished product'
        : fmt(q.count) + ' per craft · ' + (q.canReturn ? 'Returns apply' : 'No returns');
      return (
        '<tr class="' +
        (output ? 'outputRow' : '') +
        '"><td>' +
        itemLabel(q.item) +
        '<small>' +
        label +
        '</small></td><td>' +
        action +
        '</td><td>' +
        fmt(q.qty) +
        '<small>' +
        (output ? 'output' : fmt(q.used, 2) + ' used') +
        '</small></td><td>' +
        q.city +
        '<small>' +
        market +
        '</small></td><td><input aria-label="Price for ' +
        names[q.item] +
        '" class="price" type="number" step="any" min="0.0001" max="100000000000" data-cprice="' +
        key +
        '" value="' +
        (cPrices[key] ?? '') +
        '" placeholder="' +
        fmt(q.price, 2) +
        '"></td><td><b>' +
        fmt(output ? q.total : q.expense, 2) +
        '</b><small>' +
        (output ? 'net sale' : q.mode === 'own' ? 'resale value' : 'net cost') +
        '</small></td></tr>'
      );
    })
    .join('');
  return panel(
    'Recipe & market prices',
    'Scan the market side shown for each item or type a unit price. Choose Owned for materials on hand.',
    table(
      ['Item', 'Method', 'Start / output', 'Market to scan', 'Silver / unit', 'After fees'],
      rows,
    ) +
      foot(
        'Start with enough for the final craft and reuse returns. Cost values the average quantity consumed. Owned uses the after-tax value of an instant sale.',
      ),
    '<button class="compact" id="cClear">Use scans</button>',
  );
}
function craftBreakdown(p) {
  const c = craft,
    s = p.sale,
    own = p.inputs.every((x) => x.mode === 'own'),
    any = p.inputs.some((x) => x.mode === 'own');
  const fmtS = (v) => fmt(v, 2);
  let info = 'Instant trades use available order depth. ';
  if (s.post || p.inputs.some((q) => q.post))
    info += 'Scanned order quotes improve the top price by 1 silver. Orders may not fill. ';
  if ([...p.inputs, p.sale].some((q) => q.manual)) info += 'Manual prices assume full quantity. ';
  if (p.inputs.some((q) => q.post)) info += 'Buy orders include 2.5% setup. ';
  if (c.focus && p.focus && c.rrr == null && p.returns)
    info += 'Focus assumes enough for all crafts. ';
  if (recipes[c.item][2]) info += 'All output is valued at the selected quality. ';
  if (c.rrr !== null) info += 'Custom return rate applied. ';
  return panel(
    'Batch calculation',
    'Estimated silver for ' + fmt(p.output) + ' finished units',
    '<div class="pad money"><div><h3>Costs</h3>' +
      metric(
        own ? 'Sell materials now' : any ? 'Purchases + owned value' : 'Materials consumed',
        fmtS(p.material),
      ) +
      metric('Station fee', fmtS(p.station)) +
      (p.fixed ? metric('Recipe silver', fmtS(p.fixed * c.n)) : '') +
      metric('Hauling', fmtS(c.haul)) +
      metric('Total cost', fmtS(p.cost), 'total') +
      '</div><div><h3>Proceeds</h3>' +
      metric('Gross sale', fmtS(s.gross)) +
      metric('Sale fees · ' + pct(s.fee * 100), fmtS(s.ok ? s.gross * s.fee : null)) +
      metric('Net proceeds', fmtS(s.total)) +
      metric(
        own ? 'Gain from crafting' : 'Profit',
        signed(p.profit, 2),
        'total ' + color(p.profit),
      ) +
      '</div></div><div class="stockExplain"><b>Silver needed up front &nbsp; ' +
      fmtS(p.upfront) +
      '</b><p>Includes starting purchases, crafting fees and hauling. Actual returns vary. Remaining materials are valued at the same unit price.</p></div>' +
      foot(info),
  );
}
function craftFinder(book) {
  const c = craft,
    { t, e } = types[c.item];
  cPicks = [];
  for (const family of craftList) {
    const found = family.options.find((x) => x.t === t && x.e === e);
    if (!found) continue;
    const item = found.k;
    const key = graded(item, c.quality),
      side = c.sell === 'instant' ? 'request' : 'offer';
    if (!(c.dst === '*' ? cities : [c.dst]).some((city) => book.has([city, key, side].join('|'))))
      continue;
    const p = craftPlan(book, { ...c, item, alt: 0, fee: 0, city: '*', rrr: null, bonus: 0 });
    if (p.profit != null) cPicks.push({ item, p });
  }
  cPicks.sort((a, b) => b.p.profit - a.p.profit);
  if (!cPicks.length) return '';
  const rows = cPicks
    .map(
      ({ p, item }, i) =>
        '<tr><td>' +
        itemLabel(p.sale.item) +
        '</td><td>' +
        p.city +
        '</td><td>' +
        p.sale.city +
        '</td><td>' +
        fmt(p.output) +
        '</td><td class="' +
        color(p.profit) +
        '">' +
        signed(p.profit, 2) +
        '</td><td><button class="compact" data-pick="' +
        i +
        '">Open</button></td></tr>',
    )
    .join('');
  return (
    '<div class="stockList">' +
    panel(
      'T' + t + '.' + e + ' · From your scans',
      'Batch profit before station fee. Uses the first recipe, bonus city, default material method and no daily bonus or manual overrides.',
      table(['Output', 'Craft in', 'Sell in', 'Units', 'Before fee', ''], rows),
    ) +
    '</div>'
  );
}
function craftDraw(book, editing = false) {
  const c = craft;
  $('cRelist').disabled = c.sell === 'instant';
  if (
    !cMatches.length ||
    [...document.querySelectorAll('#craftSettings input')].some((x) => !x.validity.valid)
  ) {
    $('results').innerHTML =
      '<div class="panel empty">' +
      (cMatches.length
        ? 'Check the highlighted quantity or fee.'
        : 'No matching items. Try a name like Broadsword, Cabbage Soup or Realmbreaker.') +
      '</div>';
    $('export').disabled = true;
    return;
  }
  const p = (cPlan = craftPlan(book, c, cPrices, cMethods));
  $('cPlace').textContent = p.city + (p.special === p.city ? ' · Bonus' : '');
  $('cRate').textContent = pct(p.rate * 100) + ' return';
  $('cFocus').disabled = !p.focus || !p.returns || c.rrr != null;
  $('cBonus').disabled = !p.returns || c.rrr != null;
  $('cRR').disabled = !p.returns;
  $('export').disabled = p.profit == null;
  if (editing) {
    $('cTop').innerHTML = craftTop(p);
    $('cBreakdown').innerHTML = craftBreakdown(p);
    return;
  }
  const y = document.querySelector('.stockList .scroll')?.scrollTop || 0;
  $('results').innerHTML =
    '<div class="stockResult craftGrid"><div id="cTop">' +
    craftTop(p) +
    '</div>' +
    craftRows(p) +
    '<div id="cBreakdown">' +
    craftBreakdown(p) +
    '</div>' +
    craftFinder(book) +
    '</div>';
  for (const el of document.querySelectorAll('[data-method]'))
    el.value = cMethods[el.dataset.method] || c.buy;
  const scroll = document.querySelector('.stockList .scroll');
  if (scroll) scroll.scrollTop = y;
}
$('results').addEventListener('input', (ev) => {
  const el = ev.target,
    { cprice, method } = el.dataset;
  if (method) {
    cMethods[method] = el.value;
    const k = cPlan.inputs.find((q) => q.k === method).item;
    delete cPrices['buy' + k];
    delete cPrices['sell' + k];
    draw(true);
    return;
  }
  if (!cprice) return;
  if (el.value && el.validity.valid) cPrices[cprice] = +el.value;
  else delete cPrices[cprice];
  if ([...document.querySelectorAll('[data-cprice]')].some((x) => !x.validity.valid)) {
    $('export').disabled = true;
    $('cTop').innerHTML =
      '<div class="msg">Enter a positive price or clear the field for live scans.</div>';
    $('cBreakdown').innerHTML = '';
    return;
  }
  craftDraw(books(demo ? sampleOrders : savedOrders, craft.age), true);
});
$('results').addEventListener('focusout', (ev) => {
  if (ev.target.dataset.cprice)
    setTimeout(() => {
      if (tab === 'craft' && !document.activeElement?.dataset.cprice) draw();
    }, 120);
});
$('results').addEventListener('keydown', (ev) => {
  if (ev.target.dataset.cprice && ev.key === 'Enter') ev.target.blur();
});
$('results').addEventListener('click', (ev) => {
  const el = ev.target.closest('button');
  if (!el) return;
  if (el.id === 'cClear') {
    cPrices = {};
    draw(true);
  }
  if (el.dataset.pick) {
    $('cSearch').value = $('cGroup').value = '';
    craft.city = '*';
    craft.rrr = craft.fee = null;
    craft.bonus = 0;
    cPrices = {};
    cMethods = {};
    craftPick(cPicks[+el.dataset.pick].item);
    window.scrollTo(0, 0);
  }
});
function craftCSV() {
  const p = cPlan,
    c = craft;
  return [
    ['Item', names[p.sale.item]],
    ['Craft in', p.city],
    ['Crafts', c.n],
    ['Output', p.output],
    ['Return %', 100 * p.rate],
    ['Focus', c.rrr != null ? 'Custom rate' : c.focus && p.focus ? 'On' : 'Off'],
    ['Sales fees %', p.sale.fee * 100],
    [],
    [
      'Item',
      'Method',
      'Market',
      'Per craft',
      'Start or output',
      'Used or sold',
      'Unit price',
      'After fees',
      'Source',
    ],
    ...[...p.inputs, p.sale].map((q) => [
      names[q.item],
      q.mode || c.sell,
      q.city,
      q.count ?? p.yieldCount,
      q.qty,
      q.used ?? p.output,
      q.price,
      q.expense ?? q.total,
      q.manual ? 'Manual' : new Date(q.ts).toISOString(),
    ]),
    [],
    ['Material cost', p.material],
    ['Station fee', p.station],
    ['Recipe fee', p.fixed * c.n],
    ['Haul', c.haul],
    ['Upfront silver', p.upfront],
    ['Total cost', p.cost],
    ['Net sale', p.sale.total],
    ['Profit', p.profit],
    ['Profit per unit', p.profit / p.output],
    ['ROI %', p.roi],
    ['Break even', p.breakEven],
    ['Target ROI %', c.goal],
    ['Target price', p.goal],
  ];
}

// Navigation and redraws
function draw(force = false) {
  feedStatus();
  if (
    !force &&
    (document.activeElement?.dataset.cprice ||
      document.activeElement?.dataset.price ||
      document.activeElement?.dataset.bid)
  )
    return;
  document.querySelectorAll('[data-tab]').forEach((x) => {
    x.classList.toggle('on', x.dataset.tab === tab);
    if (x.dataset.tab === tab) x.setAttribute('aria-current', 'page');
    else x.removeAttribute('aria-current');
  });
  $('stockSettings').hidden = tab !== 'stock';
  $('craftSettings').hidden = tab !== 'craft';
  if (tab === 'craft') {
    if (!craft) craftStart(demo);
    $('settings').hidden = true;
    $('layout').style.display = '';
    $('heading').textContent = 'Crafting calculator';

    $('warning').textContent = cacheError;
    $('warning').hidden = !cacheError;
    $('export').textContent = 'Export craft';
    craftDraw(books(demo ? sampleOrders : savedOrders, craft.age));
    return;
  }
  if (tab === 'stock') {
    if (!stock) stockInit(demo);
    $('settings').hidden = true;
    $('layout').style.display = '';
    $('heading').textContent = 'Refine or sell?';

    $('warning').textContent = cacheError;
    $('warning').hidden = !cacheError;
    $('export').textContent = 'Export comparison';
    stockDraw(books(demo ? sampleOrders : savedOrders, stock.age));
    return;
  }
  const scrollTop = document.querySelector('.ranked .scroll')?.scrollTop || 0;
  const book = books(demo ? sampleOrders : savedOrders, cfg.age);
  const invalid = [...document.querySelectorAll('#settings input')].find((x) => !x.validity.valid);
  $('warning').textContent = invalid
    ? 'Check the highlighted setting. ' + invalid.validationMessage
    : cacheError;
  $('warning').hidden = !$('warning').textContent;
  $('settings').hidden = tab === 'scans';
  $('layout').style.display = tab === 'scans' ? 'block' : '';
  for (const key of ['tierField', 'enchField', 'sourceField', 'familyField', 'cityRow'])
    $(key).hidden = tab !== 'plan';
  for (const k of ['station', 'haul', 'bonus', 'src', 'dst'])
    $(k).parentNode.hidden = tab !== 'plan';
  $('rankField').hidden = $('rankSettings').hidden = tab !== 'rank';
  $('familyFilter').value = familyFilter;
  syncMarkets();
  const activeMarkets = new Set([...book.values()].map((list) => list[0].city));
  $('marketSummary').textContent =
    activeMarkets.size +
    ' active ' +
    (activeMarkets.size === 1 ? 'market' : 'markets') +
    '. ' +
    (activeMarkets.size < 2 ? 'Scan more cities to compare prices. ' : '') +
    'Hauling is entered manually.';
  $('city').textContent = materials[cfg.f][3];
  $('rate').textContent = pct(100 - 10000 / factor(cfg, cfg.t)) + ' return';
  $('fees').textContent =
    (cfg.buy === 'order' ? '2.5% buy setup' : 'No buy fee') +
    ' · ' +
    fmt((cfg.premium ? 4 : 8) + (cfg.sell === 'list' ? 2.5 * (1 + cfg.relist) : 0), 1) +
    '% total sale fees';
  $('relist').disabled = cfg.sell === 'instant';
  $('heading').textContent = {
    plan: 'Refining calculator',
    scans: 'Market scans',
    rank: 'Opportunities',
  }[tab];

  $('export').textContent = 'Export ' + (tab === 'rank' ? 'CSV' : tab);
  $('export').disabled = !!invalid && tab !== 'scans';
  $('results').innerHTML =
    tab === 'scans'
      ? scans(book)
      : invalid
        ? '<div class="panel empty">Enter valid batch settings to see your plan.</div>'
        : tab === 'plan'
          ? planner(book)
          : opportunities(book);
  if (tab === 'rank' && scrollTop && document.querySelector('.ranked .scroll'))
    document.querySelector('.ranked .scroll').scrollTop = scrollTop;
  if (tab === 'scans') {
    $('scanCity').value = scanCity;
    $('scanFamily').value = scanFamily;
  }
}
function selectTab(name) {
  tab = name;
  draw(true);
  window.scrollTo(0, 0);
}
$('settings').addEventListener('input', (ev) => {
  const el = ev.target,
    k = el.id;
  if (!Object.hasOwn(base, k)) return;
  if (!el.validity.valid) {
    draw();
    return;
  }
  cfg[k] =
    k === 'premium'
      ? el.value === 'yes'
      : typeof base[k] === 'number'
        ? Number(el.value)
        : el.value;
  if (k === 'f') {
    useProfile(cfg.f);
    cfg.start = 0;
  }
  if (['src', 'dst', 'station', 'bonus', 'haul'].includes(k)) rememberProfile();
  if (['src', 'dst', 'f', 'buy', 'sell', 't', 'e'].includes(k)) manual = {};
  if (k === 't' || k === 'f') sync();
  draw();
  persist();
});
$('results').addEventListener('change', (ev) => {
  const el = ev.target;
  if (el.dataset.price) {
    if (el.value && !el.validity.valid) {
      el.reportValidity();
      return;
    }
    if (el.value) manual[el.dataset.price] = Number(el.value);
    else delete manual[el.dataset.price];
  } else if (el.id === 'only') {
    readyOnly = el.checked;
    draw(true);
  } else if (el.id === 'scanCity') {
    scanCity = el.value;
    draw(true);
  } else if (el.id === 'scanFamily') {
    scanFamily = +el.value;
    draw(true);
  }
});
$('results').addEventListener('focusout', (ev) => {
  if (ev.target.dataset.price) setTimeout(() => draw(), 90);
});
$('results').addEventListener('keydown', (ev) => {
  if (ev.target.dataset.price && ev.key === 'Enter') ev.target.blur();
});
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('button');
  if (!el) return;
  const d = el.dataset;
  if (d.source || d.dest || d.auto) {
    setMarkets(d.source ? 'src' : d.dest ? 'dst' : 'both', d.source || d.dest || '*');
    selectTab('rank');
    return;
  }
  if (d.tab) {
    selectTab(d.tab);
    return;
  }
  if (d.route) {
    cfg.start = +d.route;
    sync();
    persist();
    selectTab('plan');
    return;
  }
  if (d.rank) {
    let r = ranked[+d.rank];
    useProfile(r.f);
    cfg.t = r.tier;
    cfg.e = r.ench;
    cfg.start = 0;
    manual = {};
    sync();
    persist();
    selectTab('plan');
    return;
  }
  const store = demo ? sampleOrders : savedOrders;
  if (d.remove) {
    groups[+d.remove].forEach((r) => store.delete(r.key));
    persist();
    draw(true);
    return;
  }
  switch (el.id) {
    case 'wipe':
      if (confirm('Clear all ' + (demo ? 'demo' : 'saved') + ' scans in every city?')) {
        store.clear();
        if (!demo) last = null;
        persist();
        draw(true);
      }
      break;
    case 'welcomeSetup':
    case 'help':
    case 'status':
    case 'setupEmpty':
      $('guide').showModal();
      break;
    case 'close':
      $('guide').close();
      break;
    case 'clearManual':
      manual = {};
      draw(true);
      break;
    case 'reset':
      cfg = { ...base };
      manual = {};
      profiles = defaults();
      useProfile(cfg.f);
      familyFilter = -1;
      readyOnly = false;
      sync();
      persist();
      draw(true);
      break;
    case 'welcomeDemo':
    case 'demo': {
      const inStock = tab === 'stock',
        inCraft = tab === 'craft';
      if (!demo) {
        craftSaved = {
          craft,
          cPrices,
          cMethods,
          search: $('cSearch').value,
          group: $('cGroup').value,
        };
        saved = { cfg, manual, profiles };
        stockSaved = { stock, stockManual, raw: $('qtyRaw').value, lower: $('qtyLower').value };
        profiles = defaults();
        cfg = { ...base };
        useProfile(cfg.f);
        manual = {};
        loadDemo(sampleOrders);
        demo = true;
        stock = null;
        craft = null;
      } else {
        demo = false;
        profiles = saved.profiles;
        cfg = saved.cfg;
        manual = saved.manual;
        saved = null;
        ({ craft, cPrices, cMethods } = craftSaved);
        $('cSearch').value = craftSaved.search;
        $('cGroup').value = craftSaved.group;
        if (craft) craftSync();
        craftSaved = null;
        stock = stockSaved.stock;
        stockManual = stockSaved.stockManual;
        $('qtyRaw').value = stockSaved.raw;
        $('qtyLower').value = stockSaved.lower;
        if (stock) stockSync();
        stockSaved = null;
      }
      scanCity = '*';
      scanFamily = -1;
      readyOnly = false;
      familyFilter = -1;
      sync();
      selectTab(inCraft ? 'craft' : inStock ? 'stock' : 'rank');
      break;
    }
    case 'export':
      draw(true);
      if (!$('export').disabled) download();
      break;
  }
});

// CSV export
function download() {
  let rows;
  if (tab === 'stock') rows = stockCSV();
  if (tab === 'craft') rows = craftCSV();
  if (tab === 'scans')
    rows = [
      ['City', 'Item', 'Side', 'Price', 'Qty', 'Time UTC'],
      ...groups
        .flat()
        .map((r) => [r.city, names[r.item], r.side, r.p, r.q, new Date(r.ts).toISOString()]),
    ];
  if (tab === 'rank')
    rows = [
      [
        'Raw',
        'Refined',
        'Buy in',
        'Input markets',
        'Refine in',
        'Sell in',
        'Station per 100',
        'Haul',
        'Daily bonus %',
        'Output',
        'Start tier',
        'Cost',
        'Break even',
        'Sale price',
        'Profit',
        'ROI %',
      ],
      ...ranked
        .filter((r) => !readyOnly || (r.roi != null && r.roi >= cfg.goal))
        .map((r) => [
          names[id(r.f, r.tier, r.ench, 0)],
          names[r.sale.item],
          buyCity(r),
          r.purchases.map((q) => names[q.item] + ' @ ' + q.city).join(' | '),
          materials[r.f][3],
          r.sale.city,
          profiles[r.f].station,
          profiles[r.f].haul,
          profiles[r.f].bonus,
          r.output,
          r.t,
          r.cost,
          r.breakEven,
          r.sale.price,
          r.profit,
          r.roi,
        ]),
    ];
  if (tab === 'plan') {
    const p = current;
    rows = [
      ['Item', 'Action', 'City', 'Units', 'Unit price', 'After fees', 'Source'],
      ...[...p.purchases, p.sale].map((q) => [
        names[q.item],
        q.selling ? cfg.sell : cfg.buy,
        q.city,
        q.qty,
        q.price,
        q.total,
        q.manual ? 'Manual' : q.ok ? new Date(q.ts).toISOString() : 'Missing',
      ]),
      [],
      ['Refine in', materials[cfg.f][3]],
      ['Output', 'Qty', 'Crafts', 'Raw', 'Lower', 'Return %', 'Station'],
      ...p.steps.map((s) => [names[s.item], s.qty, s.crafts, s.ore, s.lower, s.rate, s.fee]),
      [],
      ['Haul', cfg.haul],
      ['Cost', p.cost],
      ['Profit', p.profit],
      ['ROI %', p.roi],
      ['Break even', p.breakEven],
      ['Target price', p.target],
    ];
  }
  if (demo) rows.unshift(['DEMO - fictional prices']);
  const blob = new Blob(
    [
      rows
        .map((row) =>
          row
            .map((x) =>
              typeof x === 'number'
                ? Math.round(x * 10000) / 10000
                : /[",\n]/.test(String(x))
                  ? '"' + String(x).replaceAll('"', '""') + '"'
                  : x,
            )
            .join(','),
        )
        .join('\r\n'),
    ],
    { type: 'text/csv' },
  );
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'AlbionDesk-' + (demo ? 'demo-' : '') + tab + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
sync();
draw();
connect();
setInterval(() => draw(), 15000);
