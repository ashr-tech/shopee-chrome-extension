import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { bandIndex, buildBands, median, niceStep, quantile } from '../src/shared/analytics/stats.js';

describe('stats', () => {
  it('computes quantiles with interpolation and ignores missing values', () => {
    assert.equal(median([3, null, 1, 2]), 2);
    assert.equal(quantile([10, 20, 30, 40], 0.25), 17.5);
    assert.equal(median([]), null);
  });

  it('rounds band steps to friendly numbers', () => {
    assert.equal(niceStep(4.5), 5);
    assert.equal(niceStep(23_000), 25_000);
    assert.equal(niceStep(0.13), 0.2);
  });

  it('builds price bands that cover outliers', () => {
    const prices = [5, 12, 15, 18, 22, 25, 28, 31, 35, 40, 400];
    const bands = buildBands(prices);

    assert.ok(bands.length >= 4);
    assert.equal(bands.at(-1).openEnd, true);
    assert.equal(bandIndex(bands, 400), bands.length - 1);
    assert.equal(bandIndex(bands, 1), 0);
    assert.deepEqual(buildBands([7, 7, 7]), [{ min: 7, max: 7, openStart: false, openEnd: false }]);
  });
});
