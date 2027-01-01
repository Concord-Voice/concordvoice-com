import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  afterburnerGrossCharge,
  afterburnerSplit,
  cents,
  foundersOffer,
  foundersPrice,
  foundersTerms,
  money,
  selectedPrice,
  updateFoundersPrice,
} from './founders-pricing.ts';

test('founders terms preserve the signup deadline and 28-day payment recovery protection', () => {
  assert.equal(foundersOffer.signupDeadline, 'July 1, 2027');
  assert.match(foundersTerms.priceLock, /price is locked forever/);
  assert.match(foundersTerms.grace, /grace period of at least 28 days to resolve it and keep your price lock/);
  assert.match(foundersTerms.ends, /failed payment remains unresolved after the grace period/);
  assert.match(foundersTerms.ends, /cancel/);
  assert.match(foundersTerms.ends, /deleted or banned/);
});

test('founders prices use the same whole-cent rounding as the billing catalog', () => {
  assert.equal(foundersPrice(899), 449);
  assert.equal(foundersPrice(9889), 4944);
  assert.equal(foundersPrice(1499), 749);
  assert.equal(foundersPrice(16489), 8244);
  assert.equal(money(foundersPrice(cents(8.99))), '$4.49');
  assert.equal(money(foundersPrice(115489)), '$577.44');
  assert.equal(foundersPrice(0), 0);
});

test('billing and Mach selections derive both prices from the original amounts', () => {
  assert.deepEqual(selectedPrice(2199, 24189, -1000, -11000, false), { regular: 1199, founders: 599, period: '/month' });
  assert.deepEqual(selectedPrice(2199, 24189, 2000, 22000, true), { regular: 46189, founders: 23094, period: '/year' });
  assert.deepEqual(selectedPrice(0, 0, 0, 0, true), { regular: 0, founders: 0, period: '' });
});

test('switching Wing to a Mach boost and back updates price, period, and per-member copy together', () => {
  const elements = Object.fromEntries(['[data-regular]', '[data-founders]', '[data-per-member]'].map(key => [key, { textContent: '' }]));
  const periods = [{ textContent: '' }, { textContent: '' }];
  const price = {
    dataset: { monthly: '1499', yearly: '16489', members: '2', monthlyAdjustment: '1499', yearlyAdjustment: '16489' },
    querySelector: (key: string) => elements[key],
    querySelectorAll: () => periods,
  };
  updateFoundersPrice(price as unknown as HTMLElement, true);
  assert.equal(elements['[data-regular]'].textContent, '$329.78');
  assert.equal(elements['[data-founders]'].textContent, '$164.89');
  assert.equal(elements['[data-per-member]'].textContent, 'About $82.45/year per member at 2 members');
  assert.ok(periods.every(period => period.textContent === '/year'));
  price.dataset.monthlyAdjustment = '0';
  price.dataset.yearlyAdjustment = '0';
  updateFoundersPrice(price as unknown as HTMLElement, false);
  assert.equal(elements['[data-founders]'].textContent, '$7.49');
  assert.equal(elements['[data-regular]'].textContent, '$14.99');
  assert.equal(elements['[data-per-member]'].textContent, 'About $3.75/month per member at 2 members');
  assert.ok(periods.every(period => period.textContent === '/month'));
});

test('live bundled and group plans preserve Founders-50 pricing parity across Mach tiers', () => {
  const cases = [
    { label: 'Mach 1', monthly: 499, yearly: 5489, adjM: 0, adjY: 0, regM: 499, fndM: 249, regY: 5489, fndY: 2744 },
    { label: 'Mach 2', monthly: 1499, yearly: 16489, adjM: 0, adjY: 0, regM: 1499, fndM: 749, regY: 16489, fndY: 8244 },
    { label: 'Mach 3', monthly: 3499, yearly: 38489, adjM: 0, adjY: 0, regM: 3499, fndM: 1749, regY: 38489, fndY: 19244 },
    { label: 'Wing + Mach 1', monthly: 1499, yearly: 16489, adjM: 499, adjY: 5489, regM: 1998, fndM: 999, regY: 21978, fndY: 10989 },
    { label: 'Wing + Mach 2', monthly: 1499, yearly: 16489, adjM: 1499, adjY: 16489, regM: 2998, fndM: 1499, regY: 32978, fndY: 16489 },
    { label: 'Wing + Mach 3', monthly: 1499, yearly: 16489, adjM: 3499, adjY: 38489, regM: 4998, fndM: 2499, regY: 54978, fndY: 27489 },
    { label: 'Hypersonic Mach 1', monthly: 2199, yearly: 24189, adjM: -1000, adjY: -11000, regM: 1199, fndM: 599, regY: 13189, fndY: 6594 },
    { label: 'Hypersonic Mach 2', monthly: 2199, yearly: 24189, adjM: 0, adjY: 0, regM: 2199, fndM: 1099, regY: 24189, fndY: 12094 },
    { label: 'Hypersonic Mach 3', monthly: 2199, yearly: 24189, adjM: 2000, adjY: 22000, regM: 4199, fndM: 2099, regY: 46189, fndY: 23094 },
    { label: 'Squadron-4 Mach 1', monthly: 4299, yearly: 47289, adjM: -1000, adjY: -11000, regM: 3299, fndM: 1649, regY: 36289, fndY: 18144 },
    { label: 'Squadron-4 Mach 2', monthly: 4299, yearly: 47289, adjM: 0, adjY: 0, regM: 4299, fndM: 2149, regY: 47289, fndY: 23644 },
    { label: 'Squadron-4 Mach 3', monthly: 4299, yearly: 47289, adjM: 2000, adjY: 22000, regM: 6299, fndM: 3149, regY: 69289, fndY: 34644 },
    { label: 'Squadron-8 Mach 1', monthly: 7299, yearly: 80289, adjM: -1000, adjY: -11000, regM: 6299, fndM: 3149, regY: 69289, fndY: 34644 },
    { label: 'Squadron-8 Mach 2', monthly: 7299, yearly: 80289, adjM: 0, adjY: 0, regM: 7299, fndM: 3649, regY: 80289, fndY: 40144 },
    { label: 'Squadron-8 Mach 3', monthly: 7299, yearly: 80289, adjM: 2000, adjY: 22000, regM: 9299, fndM: 4649, regY: 102289, fndY: 51144 },
    { label: 'Squadron-12 Mach 1', monthly: 10499, yearly: 115489, adjM: -1000, adjY: -11000, regM: 9499, fndM: 4749, regY: 104489, fndY: 52244 },
    { label: 'Squadron-12 Mach 2', monthly: 10499, yearly: 115489, adjM: 0, adjY: 0, regM: 10499, fndM: 5249, regY: 115489, fndY: 57744 },
    { label: 'Squadron-12 Mach 3', monthly: 10499, yearly: 115489, adjM: 2000, adjY: 22000, regM: 12499, fndM: 6249, regY: 137489, fndY: 68744 },
  ];

  for (const row of cases) {
    assert.deepEqual(
      selectedPrice(row.monthly, row.yearly, row.adjM, row.adjY, false),
      { regular: row.regM, founders: row.fndM, period: '/month' },
      `${row.label} monthly`,
    );
    assert.deepEqual(
      selectedPrice(row.monthly, row.yearly, row.adjM, row.adjY, true),
      { regular: row.regY, founders: row.fndY, period: '/year' },
      `${row.label} yearly`,
    );
  }
});

test('afterburnerGrossCharge returns 0 for non-positive inputs and finds the smallest sufficient gross charge', () => {
  assert.equal(afterburnerGrossCharge(0), 0);
  assert.equal(afterburnerGrossCharge(-100), 0);

  const netAfterCardFee = (gross: number) => gross - (Math.floor((gross * 29 + 500) / 1000) + 30);
  for (const netCents of [250, 350, 375, 500, 700, 750]) {
    const gross = afterburnerGrossCharge(netCents);
    assert.ok(netAfterCardFee(gross) >= netCents, `gross ${gross} should net at least ${netCents}`);
    assert.ok(netAfterCardFee(gross - 1) < netCents, `gross - 1 (${gross - 1}) should net less than ${netCents}`);
  }
});

test('afterburnerSplit handles invalid inputs and matches catalog split totals', () => {
  assert.deepEqual(afterburnerSplit(0, 3, 500), { perContributor: 0, pool: 0 });
  assert.deepEqual(afterburnerSplit(-100, 3, 500), { perContributor: 0, pool: 0 });
  assert.deepEqual(afterburnerSplit(1499, 0, 500), { perContributor: 0, pool: 0 });
  assert.deepEqual(afterburnerSplit(1499, -2, 500), { perContributor: 0, pool: 0 });

  assert.deepEqual(afterburnerSplit(1499, 2, 500), { perContributor: 803, pool: 1605 });
  assert.deepEqual(afterburnerSplit(foundersPrice(1499), 2, 250), { perContributor: 417, pool: 833 });
  assert.deepEqual(afterburnerSplit(1499, 3, 500), { perContributor: 546, pool: 1638 });
  assert.deepEqual(afterburnerSplit(foundersPrice(1499), 3, 250), { perContributor: 288, pool: 864 });
  assert.deepEqual(afterburnerSplit(3499, 5, 500), { perContributor: 752, pool: 3759 });
  assert.deepEqual(afterburnerSplit(foundersPrice(3499), 5, 250), { perContributor: 391, pool: 1954 });
  assert.deepEqual(afterburnerSplit(3499, 7, 500), { perContributor: 546, pool: 3822 });
  assert.deepEqual(afterburnerSplit(foundersPrice(3499), 7, 250), { perContributor: 288, pool: 2016 });
});
