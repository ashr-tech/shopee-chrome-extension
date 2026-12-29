import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ListingKind } from '../src/shared/constants.js';
import { parseJsonPayload } from '../src/shared/shopee/api-frames.js';
import { RecordKind, extractShopeeRecords } from '../src/shared/shopee/response-extractor.js';
import {
  hintFrame,
  itemBasic,
  productDetailFrame,
  rating,
  ratingsFrame,
  searchItemsFrame,
  shopDetail,
  shopItemsFrame,
} from './fixtures/shopee-api.js';

const CAPTURED_AT = 1_700_100_000_000;

function extract(frame) {
  return extractShopeeRecords({ request: frame.request, payload: parseJsonPayload(frame.text) }, { capturedAt: CAPTURED_AT });
}

function ofKind(records, kind) {
  return records.filter((record) => record.kind === kind);
}

describe('extractShopeeRecords', () => {
  it('reads search results as items and a positioned listing with ads', () => {
    const items = [
      itemBasic({ itemId: 11, shopId: 1, name: 'Kemeja Flanel Pria', price: 89_000, priceBeforeDiscount: 120_000, sold: 320, historicalSold: 5400, isMall: true }),
      itemBasic({ itemId: 12, shopId: 2, name: 'Kemeja Polos', price: 45_000, sold: 80, historicalSold: 900 }),
    ];

    const records = extract(searchItemsFrame({ keyword: 'Kemeja Pria', offset: 60, items, ads: [1], totalCount: 8800 }));
    const parsed = ofKind(records, RecordKind.ITEM).map((record) => record.item);
    const listing = ofKind(records, RecordKind.LISTING)[0];

    assert.equal(parsed[0].key, '1.11');
    assert.equal(parsed[0].price, 89_000);
    assert.equal(parsed[0].priceBeforeDiscount, 120_000);
    assert.equal(parsed[0].discountPercent, 26);
    assert.equal(parsed[0].monthlySold, 320);
    assert.equal(parsed[0].historicalSold, 5400);
    assert.equal(parsed[0].rating, 4.8);
    assert.equal(parsed[0].ratingCount, 100);
    assert.deepEqual(parsed[0].ratingBreakdown, [1, 1, 3, 10, 85]);
    assert.equal(parsed[0].isMall, true);
    assert.equal(parsed[0].imageCount, 5);
    assert.equal(parsed[0].hasVideo, false);
    assert.equal(parsed[0].createdAt, 1_700_000_000_000);

    assert.equal(listing.descriptor.kind, ListingKind.SEARCH);
    assert.equal(listing.descriptor.key, 'kemeja pria');
    assert.equal(listing.descriptor.keyword, 'Kemeja Pria');
    assert.equal(listing.descriptor.sort, 'relevancy');
    assert.equal(listing.descriptor.filtered, false);
    assert.equal(listing.totalCount, 8800);
    assert.deepEqual(listing.entries, [
      { position: 60, itemKey: '1.11', ad: false },
      { position: 61, itemKey: '2.12', ad: true },
    ]);
  });

  it('marks listings that use filters', () => {
    const items = [itemBasic({ itemId: 11, shopId: 1, name: 'Kemeja', price: 10_000 })];
    const listing = ofKind(extract(searchItemsFrame({ keyword: 'kemeja', items, extraParams: '&price_min=5000' })), RecordKind.LISTING)[0];

    assert.equal(listing.descriptor.filtered, true);
  });

  it('reads shop product lists as a shop listing', () => {
    const items = [itemBasic({ itemId: 21, shopId: 9, name: 'Topi', price: 30_000 })];
    const listing = ofKind(extract(shopItemsFrame({ shopId: 9, offset: 30, items })), RecordKind.LISTING)[0];

    assert.equal(listing.descriptor.kind, ListingKind.SHOP);
    assert.equal(listing.descriptor.key, '9');
    assert.deepEqual(listing.entries, [{ position: 30, itemKey: '9.21', ad: false }]);
  });

  it('merges the product page price, review and media blocks into the item', () => {
    const shop = shopDetail({ shopId: 5, username: 'acme.store', name: 'Acme Store' });

    const records = extract(productDetailFrame({
      itemId: 55,
      shopId: 5,
      title: 'Kemeja Oxford Acme',
      price: 150_000,
      priceBeforeDiscount: 200_000,
      shop,
      models: [{ modelid: 1, name: 'S', price: 150_000 * 100_000, stock: 10, sold: 40 }],
      attributes: [{ name: 'Bahan', value: 'Katun' }],
      description: 'Kemeja katun yang nyaman dipakai.',
    }));

    const item = ofKind(records, RecordKind.ITEM)[0].item;
    const parsedShop = ofKind(records, RecordKind.SHOP)[0].shop;

    assert.equal(item.key, '5.55');
    assert.equal(item.name, 'Kemeja Oxford Acme');
    assert.equal(item.price, 150_000);
    assert.equal(item.priceBeforeDiscount, 200_000);
    assert.equal(item.discountPercent, 25);
    assert.equal(item.historicalSold, 1500);
    assert.equal(item.rating, 4.7);
    assert.equal(item.ratingCount, 200);
    assert.equal(item.likes, 340);
    assert.equal(item.imageCount, 6);
    assert.equal(item.hasVideo, true);
    assert.equal(item.brand, 'Acme');
    assert.deepEqual(item.models, [{ id: '1', name: 'S', price: 150_000, stock: 10, sold: 40 }]);
    assert.deepEqual(item.attributes, [{ name: 'Bahan', value: 'Katun' }]);
    assert.deepEqual(item.variations, [{ name: 'Size', options: ['S', 'M', 'L'] }]);
    assert.deepEqual(item.categoryPath.map((category) => category.name), ['Pakaian Pria', 'Kemeja']);

    assert.equal(parsedShop.shopId, '5');
    assert.equal(parsedShop.username, 'acme.store');
    assert.equal(parsedShop.followers, 25_000);
    assert.equal(parsedShop.ratingCount, 10_000);
    assert.equal(parsedShop.responseRate, 97);
    assert.equal(parsedShop.isPreferred, true);
  });

  it('reads ratings, the rating summary and the page they came from', () => {
    const ratings = [
      rating({ id: 1, itemId: 55, shopId: 5, stars: 5, comment: 'Bagus banget', variation: 'M', images: 2, reply: 'Terima kasih kak', tags: ['Kualitas bagus'] }),
      rating({ id: 2, itemId: 55, shopId: 5, stars: 1, comment: 'Jahitan lepas' }),
    ];

    const summary = { rating_total: 200, rating_count: [4, 6, 10, 30, 150], rcount_with_context: 90, rcount_with_image: 40 };
    const records = extract(ratingsFrame({ itemId: 55, shopId: 5, ratings, summary }));
    const parsed = ofKind(records, RecordKind.RATING).map((record) => record.rating);

    assert.equal(parsed.length, 2);
    assert.deepEqual(
      { ...parsed[0], capturedAt: undefined },
      {
        id: '1',
        itemKey: '5.55',
        stars: 5,
        text: 'Bagus banget',
        createdAt: 1_700_000_000_000,
        author: 'buyer1',
        variation: 'M',
        mediaCount: 2,
        likes: 0,
        tags: ['Kualitas bagus'],
        reply: 'Terima kasih kak',
        repliedAt: 1_700_003_600_000,
        capturedAt: undefined,
      },
    );

    assert.deepEqual(ofKind(records, RecordKind.RATING_SUMMARY)[0], {
      kind: RecordKind.RATING_SUMMARY,
      itemKey: '5.55',
      summary: { total: 200, counts: [4, 6, 10, 30, 150], withText: 90, withMedia: 40 },
    });

    assert.equal(ofKind(records, RecordKind.RATING_PAGE)[0].itemKey, '5.55');
  });

  it('reads keyword suggestions from objects and plain strings', () => {
    const fromObjects = ofKind(extract(hintFrame('kemeja', ['kemeja pria', 'kemeja wanita', 'kemeja pria'])), RecordKind.HINTS)[0];

    assert.equal(fromObjects.prefix, 'kemeja');
    assert.deepEqual(fromObjects.suggestions, ['kemeja pria', 'kemeja wanita']);

    const stringFrame = {
      request: { url: 'https://shopee.co.id/api/v4/search/search_hint?keyword=topi', method: 'GET', body: null },
      text: JSON.stringify({ data: { hint_keywords: ['topi pria', ' topi   baseball '] } }),
    };

    assert.deepEqual(ofKind(extract(stringFrame), RecordKind.HINTS)[0].suggestions, ['topi pria', 'topi baseball']);
  });

  it('returns nothing for a payload that is not JSON', () => {
    assert.deepEqual(extract({ request: { url: 'https://shopee.co.id/api/v4/pdp/get_pc', method: 'GET', body: null }, text: '<html>' }), []);
  });
});
