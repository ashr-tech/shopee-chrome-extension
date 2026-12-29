import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { RouteKind } from '../src/shared/constants.js';
import { normalizeKeyword, parseShopeeRoute } from '../src/shared/shopee/route-parser.js';

describe('parseShopeeRoute', () => {
  it('reads a search keyword and normalizes its key', () => {
    const route = parseShopeeRoute('https://shopee.co.id/search?keyword=Kemeja%20%20Pria&page=2');

    assert.deepEqual(route, { kind: RouteKind.SEARCH, key: 'kemeja pria', keyword: 'Kemeja Pria' });
  });

  it('reads product pages in slug, short and shop-name forms', () => {
    const expected = { kind: RouteKind.PRODUCT, key: '123.456', shopId: '123', itemId: '456' };

    assert.deepEqual(parseShopeeRoute('https://shopee.co.id/Kemeja-Flanel-Pria-i.123.456?sp_atk=abc'), expected);
    assert.deepEqual(parseShopeeRoute('https://shopee.sg/product/123/456'), expected);
    assert.deepEqual(parseShopeeRoute('https://shopee.com.my/acme.store/123/456'), expected);
  });

  it('reads nested category ids and keys the route by the deepest one', () => {
    const route = parseShopeeRoute('https://shopee.co.id/Pakaian-Pria-cat.11042921.11043038');

    assert.deepEqual(route, { kind: RouteKind.CATEGORY, key: '11043038', categoryIds: ['11042921', '11043038'] });
  });

  it('reads shops by username or numeric id and skips reserved paths', () => {
    assert.deepEqual(parseShopeeRoute('https://shopee.co.id/Acme.Official?page=1'), { kind: RouteKind.SHOP, key: 'acme.official', shopId: null, username: 'acme.official' });
    assert.deepEqual(parseShopeeRoute('https://shopee.co.id/shop/777/search'), { kind: RouteKind.SHOP, key: '777', shopId: '777', username: null });
    assert.equal(parseShopeeRoute('https://shopee.co.id/cart').kind, RouteKind.OTHER);
    assert.equal(parseShopeeRoute('https://shopee.co.id/search').kind, RouteKind.OTHER);
    assert.equal(parseShopeeRoute('https://shopee.co.id/').kind, RouteKind.OTHER);
  });

  it('ignores pages outside Shopee', () => {
    assert.equal(parseShopeeRoute('https://example.com/search?keyword=shoes').kind, RouteKind.OTHER);
    assert.equal(parseShopeeRoute('not a url').kind, RouteKind.OTHER);
  });
});

describe('normalizeKeyword', () => {
  it('trims, collapses spaces and lowercases', () => {
    assert.equal(normalizeKeyword('  Sepatu   LARI '), 'sepatu lari');
  });
});
