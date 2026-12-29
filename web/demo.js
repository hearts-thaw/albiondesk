import { enchants, id, materials } from './items.js';

function loadDemo(sampleOrders) {
  sampleOrders.clear();
  let num = 0;
  for (let f = 0; f < 5; f++) {
    for (let t = 2; t <= 8; t++)
      for (const e of enchants(f, t))
        for (const ref of [0, 1]) {
          if (f === 4 && ref && e) continue;
          const item = id(f, t, e, ref);
          const p = Math.round(
            (ref
              ? [0, 0, 45, 138, 395, 1020, 3150, 8400, 25400]
              : [0, 0, 53, 76, 151, 344, 836, 1900, 5300])[t] *
              (1 + f * 0.08) *
              (ref ? 2.45 : 2.55) ** e,
          );
          for (const c of new Set([
            materials[f][3],
            'Fort Sterling',
            'Thetford',
            'Lymhurst',
            'Bridgewatch',
            'Martlock',
          ])) {
            for (const side of ['offer', 'request']) {
              const price = Math.round(
                p *
                  (side === 'request' ? 0.9 : 1) *
                  (c ===
                  ['Bridgewatch', 'Martlock', 'Lymhurst', 'Thetford', 'Fort Sterling'][
                    (f + t + ref * 2) % 5
                  ]
                    ? ref
                      ? 1.06
                      : 0.93
                    : 1),
              );
              const key = 'example' + ++num;
              sampleOrders.set(key, {
                item,
                city: c,
                p: price,
                q: 50000,
                side,
                key,
                ts: Date.now(),
              });
            }
          }
        }
  }

  const special = { T5_ORE_LEVEL1: 515, T4_METALBAR_LEVEL1: 410, T5_METALBAR_LEVEL1: 1365 };
  for (const [key, r] of sampleOrders)
    if (r.side === 'request' && Object.hasOwn(special, r.item.split('@')[0]))
      sampleOrders.delete(key);
  for (const [k, p] of Object.entries(special)) {
    const key = 'stock-demo-' + k;
    sampleOrders.set(key, {
      item: k + '@1',
      city: 'Thetford',
      p,
      q: 5000,
      side: 'request',
      key,
      ts: Date.now(),
    });
  }

  for (const [item, price] of [
    ['T5_ARTEFACT_2H_AXE_AVALON', 135000],
    ['T5_2H_AXE_AVALON@4', 1500000],
    ['T4_MAIN_SWORD', 12300],
    ['T4_BAG', 8250],
    ['T4_2H_BOW', 14300],
    ['T4_HEAD_CLOTH_SET1', 5400],
  ]) {
    for (const side of ['request', 'offer']) {
      const key = 'demo5' + item + side;
      sampleOrders.set(key, {
        item,
        city: side === 'offer' ? 'Martlock' : 'Thetford',
        p: side === 'offer' ? price : Math.round(price * 0.91),
        q: 1000,
        side,
        key,
        ts: Date.now(),
      });
    }
  }
}

export { loadDemo };
