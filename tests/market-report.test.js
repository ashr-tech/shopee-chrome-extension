import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SegmentKey, buildMarketReport, monthlyRevenueOf } from '../src/shared/analytics/market-report.js';
import { DAY_MS } from '../src/shared/time.js';

const NOW = 1_700_000_000_000;

function item({ itemId, shopId = 1, ...overrides }) {
  return {
    name: `Product ${itemId}`,
    price: 100,
    monthlySold: 0,
    historicalSold: 0,
    rating: 4.8,
    ratingCount: 10,
    discountPercent: null,
    isMall: false,
    isPreferred: false,
    freeShipping: false,
    hasVideo: null,
    createdAt: NOW - 400 * DAY_MS,
    location: 'Jakarta',
    brand: null,
    likes: 0,
    ...overrides,
    key: `${shopId}.${itemId}`,
    itemId: String(itemId),
    shopId: String(shopId),
  };
}

describe('buildMarketReport', () => {
  const items = [
    item({ itemId: 1, shopId: 1, price: 10, monthlySold: 100, isMall: true, discountPercent: 20, createdAt: NOW - 20 * DAY_MS }),
    item({ itemId: 2, shopId: 1, price: 20, monthlySold: 50, isMall: true }),
    item({ itemId: 3, shopId: 2, price: 30, monthlySold: 10, discountPercent: 0 }),
    item({ itemId: 4, shopId: 3, price: 40, monthlySold: 0, location: 'Bandung' }),
    item({ itemId: 5, shopId: 3, price: 50, monthlySold: null, ratingCount: 0 }),
  ];

  const entries = [
    { position: 0, itemKey: '1.1', ad: true },
    { position: 1, itemKey: '1.2', ad: false },
    { position: 2, itemKey: '2.3', ad: false },
    { position: 3, itemKey: '3.4', ad: false },
  ];

  const report = buildMarketReport({ items, entries, now: NOW });

  it('adds up sales and estimated revenue', () => {
    assert.equal(report.productCount, 5);
    assert.equal(report.measured.sales, 4);
    assert.equal(report.totals.monthlySold, 160);
    assert.equal(report.totals.revenue, 100 * 10 + 50 * 20 + 10 * 30);
    assert.equal(monthlyRevenueOf(items[4]), null);
  });

  it('summarizes prices, ratings and shares', () => {
    assert.equal(report.prices.median, 30);
    assert.equal(report.prices.average, 30);
    assert.equal(report.prices.min, 10);
    assert.equal(report.averageRating, 4.8);
    assert.equal(report.shares.mall, 40);
    assert.equal(report.shares.ads, 25);
    assert.equal(report.shares.discounted, 20);
    assert.equal(report.shares.newListings, 20);
    assert.equal(report.averageDiscount, 20);
  });

  it('measures how concentrated sales are', () => {
    assert.equal(report.concentration.top10Share, 100);
    assert.equal(report.concentration.topShopShare, 93.75);
    assert.equal(report.concentration.shopCount, 3);
    assert.equal(report.concentration.hhi, Math.round(93.75 ** 2 + 6.25 ** 2));
  });

  it('picks highlights and groups', () => {
    assert.equal(report.highlights.bestSeller.itemId, '1');
    assert.equal(report.highlights.rising.itemId, '1');
    assert.deepEqual(report.locations.map((group) => group.name), ['Jakarta', 'Bandung']);
    assert.equal(report.topProducts.length, 3);
  });

  it('compares segments only when both sides have enough products', () => {
    const mall = report.segments.find((segment) => segment.key === SegmentKey.MALL);

    assert.deepEqual(mall.inside, { products: 2, averageMonthlySold: 75 });
    assert.equal(mall.outside.products, 3);
    assert.equal(report.segments.some((segment) => segment.key === SegmentKey.VIDEO), false);
  });

  it('builds price bands and finds the band that sells most per product', () => {
    const bands = report.priceBands.bands;

    assert.ok(bands.length >= 2);
    assert.equal(bands.reduce((total, band) => total + band.products, 0), 5);
    assert.equal(bands.reduce((total, band) => total + band.monthlySold, 0), 160);
    assert.ok(report.priceBands.sweetSpotIndex === null || bands[report.priceBands.sweetSpotIndex].products >= 2);
  });

  it('handles an empty list', () => {
    const empty = buildMarketReport({ items: [], now: NOW });

    assert.equal(empty.totals.revenue, 0);
    assert.equal(empty.prices.median, null);
    assert.equal(empty.shares.ads, null);
    assert.deepEqual(empty.priceBands, { bands: [], sweetSpotIndex: null });
  });
});
