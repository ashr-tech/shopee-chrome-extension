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
      { position: 60, itemKey: '1.11', ad: false, adKeyword: null, trafficSource: null },
      { position: 61, itemKey: '2.12', ad: true, adKeyword: null, trafficSource: null },
    ]);
  });

  it('keeps the bid keyword and traffic source of ads, as Shopee sends them without a visible label', () => {
    const items = [itemBasic({ itemId: 1, shopId: 1, name: 'Satu', price: 1000 }), itemBasic({ itemId: 2, shopId: 1, name: 'Dua', price: 1000 })];
    const frame = searchItemsFrame({ keyword: 'kemeja', items, ads: [1] });
    const payload = parseJsonPayload(frame.text);

    payload.items[0].traffic_source = 1;
    Object.assign(payload.items[1], { campaignid: 55, ads_keyword: 'kemeja pria', display_ad_tag: 0, traffic_source: 2 });

    const listing = ofKind(extractShopeeRecords({ request: frame.request, payload }, { capturedAt: CAPTURED_AT }), RecordKind.LISTING)[0];

    assert.deepEqual(listing.entries.map(({ ad, adKeyword, trafficSource }) => ({ ad, adKeyword, trafficSource })), [
      { ad: false, adKeyword: null, trafficSource: 1 },
      { ad: true, adKeyword: 'kemeja pria', trafficSource: 2 },
    ]);
  });

  it('treats entries with ad markers as ads and keeps product page items marked as detailed', () => {
    const items = [itemBasic({ itemId: 1, shopId: 1, name: 'Satu', price: 1000 }), itemBasic({ itemId: 2, shopId: 1, name: 'Dua', price: 1000 })];
    const frame = searchItemsFrame({ keyword: 'kemeja', items });
    const payload = parseJsonPayload(frame.text);

    payload.items[1].ads_keyword = 'kemeja';

    const listing = ofKind(extractShopeeRecords({ request: frame.request, payload }, { capturedAt: CAPTURED_AT }), RecordKind.LISTING)[0];
    const detailed = ofKind(extract(productDetailFrame({ itemId: 3, shopId: 1, title: 'Tiga', price: 10, priceBeforeDiscount: 20, shop: null })), RecordKind.ITEM)[0];

    assert.deepEqual(listing.entries.map((entry) => entry.ad), [false, true]);
    assert.equal(detailed.item.detailedAt, CAPTURED_AT);
    assert.equal(ofKind(extract(frame), RecordKind.ITEM)[0].item.detailedAt, undefined);
  });

  it('reads the newer search format where product data sits outside item_basic', () => {
    const frame = {
      request: { url: 'https://shopee.co.id/api/v4/search/search_items?by=relevancy&keyword=kemeja&limit=60&newest=0', method: 'GET', body: null },
      text: JSON.stringify({
        total_count: 10,
        items: [{
          item_basic: null,
          adsid: 4016,
          campaignid: 3142,
          ads_keyword: 'kemeja flanel pria',
          traffic_source: 2,
          itemid: 278,
          shopid: 109,
          item_data: {
            itemid: 278,
            shopid: 109,
            catid: 100011,
            ctime: 1_717_777_989,
            liked_count: 705,
            shopee_verified: true,
            item_rating: { rating_star: 4.75, rating_count: [1911, 10, 20, 30, 151, 1700] },
            item_card_display_price: { price: 7_219_900_000, strikethrough_price: 7_599_900_000, discount: 5 },
            item_card_display_sold_count: { historical_sold_count: 4636, monthly_sold_count: 380 },
            shop_data: { shop_name: 'Fighter_oficial' },
          },
          item_card_displayed_asset: {
            name: 'Kemeja Flanel Pria Jumbo',
            image: 'sg-hash',
            images: ['a', 'b'],
            shop_location: 'Kab. Pekalongan',
            seller_flag: { name: 'OFFICIAL_SHOP' },
            icon_in_image: { icon_type: 2, ads_text: 'Ad' },
          },
        }],
      }),
    };

    const records = extract(frame);
    const item = ofKind(records, RecordKind.ITEM)[0].item;
    const [entry] = ofKind(records, RecordKind.LISTING)[0].entries;

    assert.deepEqual(
      { name: item.name, price: item.price, before: item.priceBeforeDiscount, monthly: item.monthlySold, total: item.historicalSold, ratings: item.ratingCount, location: item.location, shop: item.shopName, mall: item.isMall, preferred: item.isPreferred },
      { name: 'Kemeja Flanel Pria Jumbo', price: 72_199, before: 75_999, monthly: 380, total: 4636, ratings: 1911, location: 'Kab. Pekalongan', shop: 'Fighter_oficial', mall: true, preferred: false },
    );
    assert.deepEqual({ ad: entry.ad, adKeyword: entry.adKeyword, trafficSource: entry.trafficSource }, { ad: true, adKeyword: 'kemeja flanel pria', trafficSource: 2 });
  });

  it('reads video and free shipping flags from the product page', () => {
    const frame = productDetailFrame({ itemId: 7, shopId: 1, title: 'Kemeja', price: 10, priceBeforeDiscount: 20, shop: null });
    const payload = parseJsonPayload(frame.text);

    Object.assign(payload.data.item, { item_has_video: true, is_free_shipping: false });
    payload.data.product_images = {};

    const [record] = ofKind(extractShopeeRecords({ request: frame.request, payload }, { capturedAt: CAPTURED_AT }), RecordKind.ITEM);

    assert.equal(record.item.hasVideo, true);
    assert.equal(record.item.freeShipping, false);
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
    assert.deepEqual(listing.entries, [{ position: 30, itemKey: '9.21', ad: false, adKeyword: null, trafficSource: null }]);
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
    assert.equal(item.description, 'Kemeja katun yang nyaman dipakai.');

    assert.equal(parsedShop.shopId, '5');
    assert.equal(parsedShop.username, 'acme.store');
    assert.equal(parsedShop.followers, 25_000);
    assert.equal(parsedShop.ratingCount, 10_000);
    assert.equal(parsedShop.responseRate, 97);
    assert.equal(parsedShop.isPreferred, true);
  });

  it('reads a rich-text description when there is no plain one', () => {
    const frame = productDetailFrame({ itemId: 56, shopId: 5, title: 'Kemeja', price: 100, priceBeforeDiscount: 120, shop: null });
    const payload = parseJsonPayload(frame.text);

    payload.data.item.rich_text_description = { paragraph_list: [{ type: 0, text: 'Baris satu' }, { type: 1, img_id: 'x' }, { type: 0, text: 'Baris dua' }] };

    const [record] = ofKind(extractShopeeRecords({ request: frame.request, payload }, { capturedAt: CAPTURED_AT }), RecordKind.ITEM);

    assert.equal(record.item.description, 'Baris satu\nBaris dua');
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
