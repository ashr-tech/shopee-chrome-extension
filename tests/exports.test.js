import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { keywordsToCsv } from '../src/shared/export/keywords-csv.js';
import { productsToCsv } from '../src/shared/export/products-csv.js';
import { reviewsToCsv } from '../src/shared/export/reviews-csv.js';
import { shopsToCsv } from '../src/shared/export/shops-csv.js';
import { HOST } from './fixtures/shopee-api.js';

const ROW_SEPARATOR = String.fromCharCode(13, 10);

function rowsOf(csv) {
  return csv.split(ROW_SEPARATOR);
}

describe('CSV exports', () => {
  it('writes products with positions, links, estimates and escaped text', () => {
    const item = {
      itemId: '55',
      shopId: '5',
      name: '=HYPERLINK("x") Kemeja, "Premium"',
      shopName: 'Acme',
      location: 'Jakarta',
      currency: 'IDR',
      price: 100,
      priceMin: 100,
      priceMax: 150,
      priceBeforeDiscount: 120,
      discountPercent: 17,
      monthlySold: 30,
      historicalSold: 900,
      rating: 4.9,
      ratingCount: 40,
      likes: 5,
      stock: 8,
      createdAt: Date.UTC(2026, 0, 1),
      isMall: true,
      isPreferred: null,
      freeShipping: false,
      brand: null,
      categoryId: '100',
    };

    const [header, line] = rowsOf(productsToCsv([{ position: 4, ad: true, organicRank: null, adKeyword: 'kemeja pria', trafficSource: 2, item, shopName: 'Acme Store' }], { host: HOST }));

    assert.ok(header.startsWith('position,is_ad,organic_rank,ad_keyword,traffic_source,item_id,shop_id,url,name,shop_name'));
    assert.ok(header.endsWith('details_loaded,quality_score,category_path,image_count,has_video,variation_groups,variation_count,specifications,description_length,description'));
    assert.ok(line.startsWith(`5,1,,kemeja pria,2,55,5,https://${HOST}/product/5/55,"'=HYPERLINK(""x"") Kemeja, ""Premium""",Acme Store,Jakarta,IDR,100,100,150,120,17,30,3000,900`));
    assert.ok(line.endsWith(',2026-01-01T00:00:00.000Z,1,,0,,100,0,,,,,,,,,'));
  });

  it('adds product page details and a quality score when details are loaded', () => {
    const item = {
      itemId: '55',
      shopId: '5',
      name: 'Kemeja Flanel Pria Lengan Panjang Katun Premium',
      price: 100,
      detailedAt: 1,
      categoryPath: [{ id: '1', name: 'Pakaian Pria' }, { id: '2', name: 'Kemeja' }],
      imageCount: 6,
      hasVideo: true,
      variations: [{ name: 'Size', options: ['M', 'L'] }],
      models: [{ name: 'M' }, { name: 'L' }],
      attributes: [{ name: 'Bahan', value: 'Katun' }],
      description: 'Kemeja katun\n#kemeja',
    };

    const [, line] = rowsOf(productsToCsv([{ position: 0, ad: false, organicRank: 1, item }], { host: HOST }));

    assert.ok(line.startsWith('1,0,1,,,55,5,'));
    assert.match(line, /,1,\d+,Pakaian Pria > Kemeja,6,1,"Size: M, L",2,Bahan: Katun,20,"Kemeja katun\n#kemeja"$/);
  });

  it('writes shops with ranks and rounded shares', () => {
    const rows = [{ shopId: '9', username: 'toko', name: 'Toko', isMall: false, location: null, products: 3, monthlySold: 40, revenue: 4000, salesShare: 33.33333, revenueShare: 50, averagePrice: 99.555, bestPosition: 2, followers: null, rating: 4.8 }];
    const [, line] = rowsOf(shopsToCsv(rows, { host: HOST }));

    assert.equal(line, `1,9,toko,Toko,https://${HOST}/toko,0,,3,40,4000,33.33,50,99.56,2,,4.8`);
  });

  it('writes reviews and keyword suggestions', () => {
    const [, review] = rowsOf(reviewsToCsv([{ id: '1', itemKey: '5.55', createdAt: Date.UTC(2026, 0, 2), stars: 5, author: null, variation: 'L', likes: 2, mediaCount: 1, tags: ['A', 'B'], reply: null, text: 'Mantap' }]));
    const [, keyword] = rowsOf(keywordsToCsv([{ text: 'kemeja pria', words: 2, prefix: 'kemeja p', containsSeed: true }], { host: HOST }));

    assert.equal(review, '1,5.55,2026-01-02T00:00:00.000Z,5,,L,2,1,A; B,,Mantap');
    assert.equal(keyword, `kemeja pria,2,kemeja p,1,https://${HOST}/search?keyword=kemeja%20pria`);
  });
});
