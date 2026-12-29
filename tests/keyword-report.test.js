import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DifficultyLevel, adKeywordReport, analyzeTitleTerms, buildKeywordReport, findRanks, listingRows, organicRanking } from '../src/shared/analytics/keyword-report.js';

function product(index, overrides = {}) {
  return {
    key: `${overrides.shopId ?? index}.${index}`,
    itemId: String(index),
    shopId: String(overrides.shopId ?? index),
    name: `Kemeja Flanel Pria Lengan Panjang ${index}`,
    shopName: `Toko ${index}`,
    price: 100_000,
    monthlySold: 100,
    ratingCount: 1000,
    rating: 4.85,
    isMall: false,
    ...overrides,
  };
}

function listingOf(items, ads = []) {
  return {
    kind: 'search',
    key: 'kemeja flanel',
    keyword: 'Kemeja Flanel',
    totalCount: 25_000,
    entries: items.map((item, position) => ({ position, itemKey: item.key, ad: ads.includes(position) })),
  };
}

describe('buildKeywordReport', () => {
  const items = Array.from({ length: 20 }, (_, index) => product(index + 1, { isMall: index < 5 }));
  const report = buildKeywordReport({ listing: listingOf(items, [0, 1, 2]), items });

  it('measures the first page', () => {
    assert.equal(report.keyword, 'Kemeja Flanel');
    assert.equal(report.firstPage.products, 20);
    assert.equal(report.firstPage.ads, 3);
    assert.equal(report.firstPage.monthlySold, 2000);
    assert.equal(report.firstPage.revenue, 200_000_000);
    assert.equal(report.firstPage.medianPrice, 100_000);
  });

  it('scores difficulty from the top organic results', () => {
    const factors = Object.fromEntries(report.difficulty.factors.map((factor) => [factor.key, factor]));

    assert.equal(report.topOrganic.length, 17);
    assert.equal(factors.reviews.value, 1000);
    assert.equal(factors.sales.value, 100);
    assert.equal(factors.mall.value, (2 / 17) * 100);
    assert.equal(factors.ads.value, 15);
    assert.ok(report.difficulty.score > 0 && report.difficulty.score < 100);
    assert.ok(Object.values(DifficultyLevel).includes(report.difficulty.level));
    assert.ok(report.opportunity.score >= 0 && report.opportunity.score <= 100);
  });

  it('skips scoring when too few results are collected', () => {
    const few = items.slice(0, 3);
    const sparse = buildKeywordReport({ listing: listingOf(few), items: few });

    assert.equal(sparse.difficulty.score, null);
    assert.equal(sparse.opportunity.score, null);
  });
});

describe('analyzeTitleTerms', () => {
  it('ranks title words by the sales of the products that use them and flags keyword words', () => {
    const items = [
      { key: 'a', name: 'Kemeja Flanel Pria Premium', monthlySold: 300 },
      { key: 'b', name: 'Kemeja Flanel Wanita Premium', monthlySold: 100 },
      { key: 'c', name: 'Kemeja Polos untuk Pria', monthlySold: 50 },
    ];

    const terms = analyzeTitleTerms(items, { keyword: 'kemeja flanel' });
    const byTerm = Object.fromEntries(terms.words.map((word) => [word.term, word]));

    assert.equal(byTerm.kemeja.products, 3);
    assert.equal(byTerm.kemeja.inKeyword, true);
    assert.equal(byTerm.premium.monthlySold, 400);
    assert.equal(byTerm.premium.inKeyword, false);
    assert.equal(byTerm.pria.products, 2);
    assert.equal(byTerm.untuk, undefined);
    assert.equal(byTerm.wanita, undefined);
    assert.ok(terms.phrases.some((phrase) => phrase.term === 'kemeja flanel'));
  });
});

describe('findRanks', () => {
  it('finds a shop by name with its page, slot and organic rank', () => {
    const items = [product(1), product(2), product(3, { shopName: 'Acme Official' })];
    const rows = listingRows(listingOf(items, [0]), items);
    const matches = findRanks({ rows, shops: [{ shopId: '3', name: 'Acme Official', username: 'acme' }], query: 'acme' });

    assert.deepEqual(matches.map(({ position, page, slot, ad, organicRank }) => ({ position, page, slot, ad, organicRank })), [
      { position: 2, page: 1, slot: 3, ad: false, organicRank: 2 },
    ]);

    assert.deepEqual(organicRanking(rows).map((entry) => entry.rank), [1, 2]);
    assert.deepEqual(findRanks({ rows, shops: [], query: '  ' }), []);
  });
});

describe('adKeywordReport', () => {
  it('counts the keywords behind ads with their shops and best position', () => {
    const rows = [
      { position: 0, ad: true, adKeyword: 'Kemeja Pria', item: { shopId: '1' } },
      { position: 3, ad: true, adKeyword: 'kemeja pria', item: { shopId: '2' } },
      { position: 5, ad: true, adKeyword: 'kemeja flanel', item: { shopId: '1' } },
      { position: 1, ad: true, adKeyword: null, item: { shopId: '3' } },
      { position: 2, ad: false, adKeyword: 'ignored', item: { shopId: '4' } },
    ];

    assert.deepEqual(adKeywordReport(rows), [
      { keyword: 'Kemeja Pria', ads: 2, shops: 2, bestPosition: 1 },
      { keyword: 'kemeja flanel', ads: 1, shops: 1, bestPosition: 6 },
    ]);
  });
});
