import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PageSession, listingScope, ratingScope } from '../src/content/page-session.js';
import { ListingKind } from '../src/shared/constants.js';
import {
  hintFrame,
  itemBasic,
  productDetailFrame,
  rating,
  ratingsFrame,
  searchItemsFrame,
  shopDetail,
  shopDetailFrame,
} from './fixtures/shopee-api.js';

function page(offset, count, { shopId = 1 } = {}) {
  return Array.from({ length: count }, (_, index) => itemBasic({
    itemId: 1000 + offset + index,
    shopId: shopId + (index % 3),
    name: `Kemeja ${offset + index}`,
    price: 50_000 + index * 1000,
    sold: 10 * (index + 1),
  }));
}

describe('PageSession', () => {
  it('joins pages of one search into a single positioned listing', () => {
    const session = new PageSession();

    assert.equal(session.ingestFrame(searchItemsFrame({ keyword: 'kemeja', offset: 0, items: page(0, 3), ads: [0] })), true);
    session.ingestFrame(searchItemsFrame({ keyword: 'Kemeja', offset: 60, items: page(60, 2) }));

    const listing = session.listingFor(ListingKind.SEARCH, ['kemeja']);

    assert.deepEqual(listing.entries.map((entry) => entry.position), [0, 1, 2, 60, 61]);
    assert.equal(listing.entries[0].ad, true);
    assert.equal(listing.totalCount, 1234);
    assert.equal(session.captureCount(listingScope(ListingKind.SEARCH, 'kemeja')), 2);
    assert.equal(session.collectedCount(listingScope(ListingKind.SEARCH, 'kemeja')), 5);
    assert.equal(session.itemsByKeys(listing.entries.map((entry) => entry.itemKey)).length, 5);
  });

  it('keeps search fields when the product page adds its details', () => {
    const session = new PageSession();
    const shop = shopDetail({ shopId: 5, username: 'acme.store', name: 'Acme Store' });

    session.ingestFrame(searchItemsFrame({ keyword: 'kemeja', items: [itemBasic({ itemId: 55, shopId: 5, name: 'Kemeja Oxford', price: 150_000, sold: 77 })] }));
    session.ingestFrame(productDetailFrame({ itemId: 55, shopId: 5, title: 'Kemeja Oxford Acme', price: 149_000, priceBeforeDiscount: 200_000, shop }));

    const item = session.item('5.55');

    assert.equal(item.monthlySold, 77);
    assert.equal(item.price, 149_000);
    assert.equal(item.name, 'Kemeja Oxford Acme');
    assert.deepEqual(item.variations, [{ name: 'Size', options: ['S', 'M', 'L'] }]);
    assert.equal(session.shop('5').name, 'Acme Store');
    assert.equal(session.shopByUsername('ACME.STORE').shopId, '5');
    assert.deepEqual(session.categoryNames(['100002', '999']), [['100002', 'Kemeja']]);
  });

  it('fills shop names from items without overwriting full shop details', () => {
    const session = new PageSession();

    session.ingestFrame(shopDetailFrame(shopDetail({ shopId: 3, username: 'toko', name: 'Toko Resmi' })));
    session.ingestFrame(searchItemsFrame({ keyword: 'topi', items: [itemBasic({ itemId: 1, shopId: 3, name: 'Topi', price: 20_000, shopName: 'Old Name' })] }));
    session.ingestFrame(searchItemsFrame({ keyword: 'topi', items: [itemBasic({ itemId: 2, shopId: 4, name: 'Topi Lain', price: 25_000, shopName: 'Toko Baru' })] }));

    assert.equal(session.shop('3').name, 'Toko Resmi');
    assert.equal(session.shop('3').followers, 25_000);
    assert.equal(session.shop('4').name, 'Toko Baru');
    assert.equal(session.itemsOfShop('3').length, 1);
  });

  it('collects ratings per product and counts each page Shopee loads', () => {
    const session = new PageSession();
    const ratings = [rating({ id: 1, itemId: 55, shopId: 5, stars: 5 }), rating({ id: 2, itemId: 55, shopId: 5, stars: 3 })];

    session.ingestFrame(ratingsFrame({ itemId: 55, shopId: 5, ratings }));
    session.ingestFrame(ratingsFrame({ itemId: 55, shopId: 5, ratings: [ratings[0]], offset: 6 }));

    assert.equal(session.ratingsFor('5.55').length, 2);
    assert.equal(session.captureCount(ratingScope('5.55')), 2);
    assert.equal(session.collectedCount(ratingScope('5.55')), 2);
  });

  it('stores keyword suggestions by normalized prefix and clears everything on reset', () => {
    const session = new PageSession();

    session.ingestFrame(hintFrame('Kemeja ', ['kemeja pria']));
    session.ingestFrame(searchItemsFrame({ keyword: 'kemeja', items: page(0, 2) }));

    assert.deepEqual(session.hintsFor('kemeja').suggestions, ['kemeja pria']);

    session.reset();

    assert.equal(session.listingFor(ListingKind.SEARCH, ['kemeja']), null);
    assert.equal(session.hints().length, 0);
    assert.equal(session.stats().itemsInMemory, 0);
    assert.equal(session.stats().responsesParsed, 2);
  });
});
