import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { calculateProfit } from '../src/shared/analytics/profit.js';

const TOLERANCE = 1e-6;

function assertNear(actual, expected) {
  assert.ok(Math.abs(actual - expected) < TOLERANCE, `expected ${actual} to be close to ${expected}`);
}

describe('calculateProfit', () => {
  it('subtracts percentage and fixed fees and costs', () => {
    const result = calculateProfit({
      price: 100_000,
      cost: 50_000,
      adminFeePercent: 8,
      serviceFeePercent: 4,
      paymentFeePercent: 1,
      adsPercent: 5,
      fixedFee: 1_000,
      otherCost: 2_000,
    });

    assertNear(result.totalFees, 19_000);
    assertNear(result.profit, 29_000);
    assertNear(result.margin, 29);
    assertNear(result.roi, 58);
    assertNear(result.breakEvenPrice, 53_000 / 0.82);
  });

  it('returns nothing without a price and no ROI without a cost', () => {
    const inputs = { cost: 0, adminFeePercent: 0, serviceFeePercent: 0, paymentFeePercent: 0, adsPercent: 0, fixedFee: 0, otherCost: 0 };

    assert.equal(calculateProfit({ ...inputs, price: 0 }), null);
    assert.equal(calculateProfit({ ...inputs, price: 10 }).roi, null);
  });
});
