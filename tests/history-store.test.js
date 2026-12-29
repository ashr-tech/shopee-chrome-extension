import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { TrackedKind } from '../src/shared/constants.js';
import { ENTITY_INDEX_KEY, HistoryStore, entityKeyOf, historyKeyFor } from '../src/shared/storage/history-store.js';

class MemoryStorage {
  data = {};

  async get(keys) {
    const list = Array.isArray(keys) ? keys : [keys];

    return Object.fromEntries(list.filter((key) => key in this.data).map((key) => [key, structuredClone(this.data[key])]));
  }

  async set(items) {
    Object.assign(this.data, structuredClone(items));
  }

  async remove(keys) {
    (Array.isArray(keys) ? keys : [keys]).forEach((key) => delete this.data[key]);
  }
}

const DAY_ONE = new Date(2026, 11, 1, 10).getTime();
const DAY_ONE_LATER = new Date(2026, 11, 1, 18).getTime();
const DAY_TWO = new Date(2026, 11, 2, 9).getTime();

function productSnapshot(sold, price = 100) {
  return { kind: TrackedKind.PRODUCT, key: '5.55', name: 'Kemeja', url: 'https://shopee.co.id/product/5/55', currency: 'IDR', metrics: { price, historicalSold: sold } };
}

describe('HistoryStore', () => {
  it('keeps one point per day and indexes the first and latest points', async () => {
    const storage = new MemoryStorage();
    const store = new HistoryStore(storage);
    const entityKey = entityKeyOf(TrackedKind.PRODUCT, '5.55');

    await store.record(productSnapshot(100), DAY_ONE);
    await store.record(productSnapshot(110), DAY_ONE_LATER);
    await store.record(productSnapshot(150, 90), DAY_TWO);

    const points = await store.load(entityKey);
    const [entity] = await store.listEntities();

    assert.deepEqual(points.map((point) => [point.day, point.historicalSold]), [['2026-12-01', 110], ['2026-12-02', 150]]);
    assert.equal(entity.first.historicalSold, 110);
    assert.equal(entity.latest.price, 90);
    assert.equal(entity.days, 2);
    assert.equal(entity.currency, 'IDR');
    assert.equal(entity.tracked, false);
  });

  it('tracks entities and records their search positions in keyword snapshots', async () => {
    const storage = new MemoryStorage();
    const store = new HistoryStore(storage);

    await store.setTracked({ kind: TrackedKind.PRODUCT, key: '5.55', name: 'Kemeja', url: null }, true, DAY_ONE);
    await store.setTracked({ kind: TrackedKind.SHOP, key: '9', name: 'Toko', url: null }, true, DAY_ONE);

    await store.record({
      kind: TrackedKind.KEYWORD,
      key: 'kemeja',
      name: 'kemeja',
      url: null,
      metrics: { totalCount: 900 },
      ranking: [
        { rank: 1, position: 2, itemKey: '9.1', shopId: '9' },
        { rank: 2, position: 3, itemKey: '5.55', shopId: '5' },
      ],
    }, DAY_TWO);

    const [point] = await store.load(entityKeyOf(TrackedKind.KEYWORD, 'kemeja'));
    const entities = await store.listEntities();

    assert.deepEqual(point.ranks, { 'product:5.55': 2, 'shop:9': 1 });
    assert.equal(entities.filter((entity) => entity.tracked).length, 2);

    await store.setTracked({ kind: TrackedKind.PRODUCT, key: '5.55' }, false, DAY_TWO);

    const index = storage.data[ENTITY_INDEX_KEY];

    assert.equal(index['product:5.55'].tracked, false);
    assert.equal(index['product:5.55'].name, 'Kemeja');
    assert.equal(index['product:5.55'].trackedAt, null);
  });

  it('removes the oldest untracked entities beyond the limit and keeps tracked ones', async () => {
    const storage = new MemoryStorage();
    const store = new HistoryStore(storage);

    await store.setTracked({ kind: TrackedKind.SHOP, key: 'kept', name: 'Kept' }, true, 0);

    for (let index = 0; index < 502; index += 1) {
      await store.record({ kind: TrackedKind.SHOP, key: `shop-${index}`, name: `Shop ${index}`, metrics: { followers: index } }, DAY_ONE + index);
    }

    const index = storage.data[ENTITY_INDEX_KEY];

    assert.equal(Object.values(index).filter((entity) => !entity.tracked).length, 500);
    assert.ok(index['shop:kept']);
    assert.equal(index['shop:shop-0'], undefined);
    assert.equal(storage.data[historyKeyFor('shop:shop-0')], undefined);
    assert.ok(storage.data[historyKeyFor('shop:shop-501')]);
  });
});
