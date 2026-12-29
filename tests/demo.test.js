import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDemo } from '../web/demo.js';
import { books } from '../web/market.js';
import { base, plan } from '../web/refining.js';
import { stockCompare } from '../web/leftovers.js';
import { craftPlan } from '../web/crafting.js';

const orders = new Map();
loadDemo(orders);
const book = books(orders, 60);

test('the first demo batch produces 100 steel bars', () => {
  const result = plan(book, base);
  assert.equal(result.output, 100);
  assert.equal(result.breakEven, 281);
  assert.equal(Math.round(result.profit), 12830);
});

test('hauling can reverse the decision to refine inventory', () => {
  const settings = { ...base, t: 5, e: 1, station: 380 };
  const gain = (haul) => stockCompare(book, { ...settings, haul }, 240, 307).difference;
  assert.equal(gain(0).toFixed(2), '12032.26');
  assert.equal(gain(15000).toFixed(2), '-2967.74');
});

test('the crafting demo charges for all five non-returnable artifacts', () => {
  const settings = {
    ...base,
    n: 5,
    item: 'T5_2H_AXE_AVALON@4',
    alt: 0,
    quality: 1,
    city: '*',
    focus: false,
    rrr: null,
    fee: 3500,
  };
  const result = craftPlan(book, settings);
  assert.equal(result.inputs[2].expense, 675000);
  assert.equal(result.profit.toFixed(2), '1766190.81');
});
