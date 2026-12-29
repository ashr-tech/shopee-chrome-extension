import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { collectSuggestions } from '../src/shared/analytics/keyword-suggestions.js';
import { keywordSnapshot, productSnapshot, shopSnapshot, snapshotSignature } from '../src/shared/analytics/snapshots.js';
import { TrackedKind } from '../src/shared/constants.js';
import { regionForHost } from '../src/shared/shopee/regions.js';

const REGION = regionForHost('www.shopee.co.id');

function items(count) {
  return Array.from({ length: count }, (_, index) => ({
    key: `${index}.${index}`,
    itemId: String(index),
    shopId: String(index),
    name: `Kemeja ${index}`,
    price: 1000,
    monthlySold: 10,
    ratingCount: 5,
    rating: 4.8,
    isMall: false,
  }));
}

function listing(sort, filtered = false, products = items(6)) {
  return {
    kind: 'search',
    key: 'kemeja',
    keyword: 'Kemeja',
    sort,
    filtered,
    totalCount: 500,
    entries: products.map((item, position) => ({ position, itemKey: item.key, ad: position === 0 })),
  };
}

describe('snapshots', () => {
  it('records relevance-sorted, unfiltered searches with their organic ranking', () => {
    const products = items(6);
    const snapshot = keywordSnapshot(listing('relevancy', false, products), products, REGION);

    assert.equal(snapshot.kind, TrackedKind.KEYWORD);
    assert.equal(snapshot.url, 'https://shopee.co.id/search?keyword=Kemeja');
    assert.equal(snapshot.metrics.totalCount, 500);
    assert.equal(snapshot.metrics.firstPageSold, 60);
    assert.equal(snapshot.metrics.adSlots, 1);
    assert.deepEqual(snapshot.ranking.slice(0, 2), [
      { rank: 1, position: 1, itemKey: '1.1', shopId: '1' },
      { rank: 2, position: 2, itemKey: '2.2', shopId: '2' },
    ]);
  });

  it('skips searches sorted another way or filtered', () => {
    const products = items(6);

    assert.equal(keywordSnapshot(listing('sales', false, products), products, REGION), null);
    assert.equal(keywordSnapshot(listing('relevancy', true, products), products, REGION), null);
  });

  it('builds product and shop snapshots with links', () => {
    const product = productSnapshot({ key: '5.55', shopId: '5', itemId: '55', name: 'Kemeja', currency: null, price: 10, historicalSold: 3 }, REGION);
    const shop = shopSnapshot({ shopId: '5', username: 'acme', name: null, followers: 10 }, REGION);

    assert.equal(product.url, 'https://shopee.co.id/product/5/55');
    assert.equal(product.currency, 'IDR');
    assert.equal(shop.name, 'acme');
    assert.equal(shop.url, 'https://shopee.co.id/acme');
    assert.notEqual(snapshotSignature(product), snapshotSignature({ ...product, metrics: { ...product.metrics, price: 11 } }));
  });
});

describe('collectSuggestions', () => {
  it('orders suggestions by the explored prefixes and removes duplicates', () => {
    const hints = [
      { prefix: 'kemeja b', suggestions: ['kemeja batik', 'kemeja pria'] },
      { prefix: 'kemeja', suggestions: ['kemeja pria', 'Kemeja Wanita'] },
    ];

    const suggestions = collectSuggestions(hints, { prefixes: ['kemeja', 'kemeja b', 'kemeja c'], seed: 'kemeja' });

    assert.deepEqual(suggestions.map((suggestion) => [suggestion.text, suggestion.prefix, suggestion.words]), [
      ['kemeja pria', 'kemeja', 2],
      ['Kemeja Wanita', 'kemeja', 2],
      ['kemeja batik', 'kemeja b', 2],
    ]);

    assert.equal(suggestions.every((suggestion) => suggestion.containsSeed), true);
  });
});
