import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DetailWorkerCoordinator } from '../src/background/detail-worker-coordinator.js';
import { DetailCollector } from '../src/content/detail-collector.js';
import { buildListingDetailsReport } from '../src/shared/analytics/listing-details-report.js';
import { detailLookupPath, selectDetailTargets } from '../src/shared/collection/detail-targets.js';
import { DetailRunMode, DetailRunStopReason, LookupResult, MessageType } from '../src/shared/constants.js';
import { DetailRunStore } from '../src/shared/storage/detail-run-store.js';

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

function fakeBrowser({ originReachable = true } = {}) {
  const calls = { created: [], removed: [], updated: [], messages: [] };

  return {
    calls,
    windows: {
      create: async (options) => {
        calls.created.push(options);

        return { id: 50, tabs: [{ id: 900 }] };
      },
      remove: async (windowId) => {
        calls.removed.push(windowId);
      },
    },
    tabs: {
      update: async (tabId, options) => {
        calls.updated.push([tabId, options.url]);
      },
      sendMessage: async (tabId, message) => {
        calls.messages.push([tabId, message]);

        if (!originReachable) {
          throw new Error('No receiving end');
        }

        return { ok: true };
      },
    },
  };
}

const NO_PACE = Object.freeze({ minDelayMs: 0, maxDelayMs: 0 });

const TARGETS = [
  { itemKey: '5.1', shopId: '5', itemId: '1' },
  { itemKey: '5.2', shopId: '5', itemId: '2' },
  { itemKey: '6.3', shopId: '6', itemId: '3' },
];

function waitFor(condition) {
  return new Promise((resolve) => {
    const check = () => (condition() ? resolve() : setTimeout(check, 5));

    check();
  });
}

describe('detail targets', () => {
  it('keeps list order, skips products with details and builds the lookup path', () => {
    const items = [
      { key: '5.1', shopId: '5', itemId: '1', detailedAt: 1 },
      { key: '5.2', shopId: '5', itemId: '2', detailedAt: null },
      { key: '6.3', shopId: '6', itemId: '3' },
    ];

    assert.deepEqual(selectDetailTargets(items, 1), [{ itemKey: '5.2', shopId: '5', itemId: '2' }]);
    assert.equal(detailLookupPath(TARGETS[0], 420), '/api/v4/pdp/get_pc?item_id=1&shop_id=5&tz_offset_minutes=420&detail_level=0');
  });
});

describe('DetailCollector', () => {
  it('loads details through the page while Shopee answers', async () => {
    const looked = [];
    const collector = new DetailCollector({
      lookup: async (target) => {
        looked.push(target.itemKey);

        return target.itemKey === '5.2' ? LookupResult.MISSING : LookupResult.LOADED;
      },
      startBackground: async () => true,
      cancelBackground: () => {},
      onChange: () => {},
      pace: NO_PACE,
    });

    collector.start(TARGETS);
    await waitFor(() => !collector.status().running);

    assert.deepEqual(looked, ['5.1', '5.2', '6.3']);
    assert.deepEqual(collector.status(), { running: false, mode: DetailRunMode.PAGE, total: 3, done: 3, loaded: 2, failed: 1, stopReason: DetailRunStopReason.COMPLETED });
  });

  it('moves to a background window when the first page lookups all fail', async () => {
    const started = [];
    const collector = new DetailCollector({
      lookup: async () => LookupResult.MISSING,
      startBackground: async (targets) => {
        started.push(targets.map((target) => target.itemKey));

        return true;
      },
      cancelBackground: () => {},
      onChange: () => {},
      pace: NO_PACE,
    });

    collector.start(TARGETS);
    await waitFor(() => started.length > 0);

    assert.deepEqual(started, [['5.1', '5.2', '6.3']]);
    assert.equal(collector.status().mode, DetailRunMode.BACKGROUND);
    assert.equal(collector.status().done, 0);

    collector.applyBackgroundResult({ loaded: true });
    collector.applyBackgroundResult({ loaded: false });
    collector.finishBackground(DetailRunStopReason.COMPLETED);

    assert.deepEqual(collector.status(), { running: false, mode: DetailRunMode.BACKGROUND, total: 3, done: 2, loaded: 1, failed: 1, stopReason: DetailRunStopReason.COMPLETED });
  });

  it('cancels the background window when stopped', async () => {
    let cancelled = 0;
    const collector = new DetailCollector({
      lookup: async () => LookupResult.MISSING,
      startBackground: async () => true,
      cancelBackground: () => {
        cancelled += 1;
      },
      onChange: () => {},
      pace: NO_PACE,
    });

    collector.start(TARGETS);
    await waitFor(() => collector.status().mode === DetailRunMode.BACKGROUND);
    collector.stop();

    assert.equal(cancelled, 1);
    assert.equal(collector.status().stopReason, DetailRunStopReason.STOPPED);
    assert.equal(collector.start([]), false);
  });
});

describe('DetailCollector verification', () => {
  it('stops at once when Shopee asks for verification instead of opening a window', async () => {
    let started = 0;
    const collector = new DetailCollector({
      lookup: async (target) => (target.itemKey === '5.1' ? LookupResult.LOADED : LookupResult.VERIFICATION),
      startBackground: async () => {
        started += 1;

        return true;
      },
      cancelBackground: () => {},
      onChange: () => {},
      pace: NO_PACE,
    });

    collector.start(TARGETS);
    await waitFor(() => !collector.status().running);

    assert.equal(started, 0);
    assert.deepEqual(collector.status(), { running: false, mode: DetailRunMode.PAGE, total: 3, done: 1, loaded: 1, failed: 0, stopReason: DetailRunStopReason.VERIFICATION });
  });
});

describe('DetailWorkerCoordinator', () => {
  it('opens a minimized window, hands out tasks in order and closes when done', async () => {
    const browser = fakeBrowser();
    const coordinator = new DetailWorkerCoordinator({ store: new DetailRunStore(new MemoryStorage()), tabs: browser.tabs, windows: browser.windows });

    assert.deepEqual(await coordinator.begin(7, { targets: TARGETS, host: 'shopee.co.id' }), { ok: true });
    assert.deepEqual(browser.calls.created, [{ url: 'https://shopee.co.id/product/5/1', state: 'minimized', focused: false }]);
    assert.deepEqual(await coordinator.claim(900), { task: { itemKey: '5.1', position: 1, count: 3 } });
    assert.deepEqual(await coordinator.claim(901), { task: null });

    await coordinator.complete(900, { item: { key: '5.1' }, shop: null, loaded: true });

    assert.deepEqual(browser.calls.messages.at(-1), [7, { type: MessageType.DETAIL_RESULT, item: { key: '5.1' }, shop: null, loaded: true }]);
    assert.deepEqual(browser.calls.updated, [[900, 'https://shopee.co.id/product/5/2']]);
    assert.deepEqual(await coordinator.claim(900), { task: { itemKey: '5.2', position: 2, count: 3 } });

    await coordinator.complete(900, { loaded: false });
    await coordinator.complete(900, { loaded: true });

    assert.deepEqual(browser.calls.removed, [50]);
    assert.deepEqual(browser.calls.messages.at(-1), [7, { type: MessageType.DETAIL_WORKER_FINISHED, stopReason: DetailRunStopReason.COMPLETED }]);
    assert.deepEqual(await coordinator.claim(900), { task: null });
  });

  it('stops as blocked when the first products all fail', async () => {
    const browser = fakeBrowser();
    const coordinator = new DetailWorkerCoordinator({ store: new DetailRunStore(new MemoryStorage()), tabs: browser.tabs, windows: browser.windows });
    const targets = [...TARGETS, { itemKey: '6.4', shopId: '6', itemId: '4' }];

    await coordinator.begin(7, { targets, host: 'shopee.co.id' });

    for (let index = 0; index < 3; index += 1) {
      await coordinator.complete(900, { loaded: false });
    }

    assert.deepEqual(browser.calls.messages.at(-1), [7, { type: MessageType.DETAIL_WORKER_FINISHED, stopReason: DetailRunStopReason.BLOCKED }]);
    assert.deepEqual(browser.calls.removed, [50]);
  });

  it('stops and closes the window when a product page asks for verification', async () => {
    const browser = fakeBrowser();
    const coordinator = new DetailWorkerCoordinator({ store: new DetailRunStore(new MemoryStorage()), tabs: browser.tabs, windows: browser.windows });

    await coordinator.begin(7, { targets: TARGETS, host: 'shopee.co.id' });
    await coordinator.complete(900, { loaded: false, verification: true });

    assert.deepEqual(browser.calls.messages, [[7, { type: MessageType.DETAIL_WORKER_FINISHED, stopReason: DetailRunStopReason.VERIFICATION }]]);
    assert.deepEqual(browser.calls.removed, [50]);
  });

  it('ends the run when the window or the original tab closes', async () => {
    const browser = fakeBrowser();
    const coordinator = new DetailWorkerCoordinator({ store: new DetailRunStore(new MemoryStorage()), tabs: browser.tabs, windows: browser.windows });

    await coordinator.begin(7, { targets: TARGETS, host: 'shopee.co.id' });
    await coordinator.handleTabRemoved(900);

    assert.deepEqual(browser.calls.messages.at(-1), [7, { type: MessageType.DETAIL_WORKER_FINISHED, stopReason: DetailRunStopReason.WINDOW_CLOSED }]);

    await coordinator.begin(7, { targets: TARGETS, host: 'shopee.co.id' });
    await coordinator.handleTabRemoved(7);

    assert.equal(browser.calls.removed.length, 2);
    assert.deepEqual(await coordinator.claim(900), { task: null });
  });

  it('closes the window when the original tab cannot receive results', async () => {
    const browser = fakeBrowser({ originReachable: false });
    const coordinator = new DetailWorkerCoordinator({ store: new DetailRunStore(new MemoryStorage()), tabs: browser.tabs, windows: browser.windows });

    await coordinator.begin(7, { targets: TARGETS, host: 'shopee.co.id' });

    assert.deepEqual(await coordinator.complete(900, { loaded: true }), { ok: false });
    assert.deepEqual(browser.calls.removed, [50]);
  });
});

describe('buildListingDetailsReport', () => {
  it('scores products with details and compares sales by score band', () => {
    const strong = {
      key: 'a',
      name: 'Kemeja Flanel Pria Lengan Panjang Katun Premium Original',
      detailedAt: 1,
      imageCount: 9,
      hasVideo: true,
      models: [{}, {}],
      attributes: [{}, {}, {}, {}, {}],
      variations: [{ name: 'Size', options: ['M'] }],
      rating: 4.9,
      ratingCount: 500,
      stock: 100,
      discountPercent: 10,
      freeShipping: true,
      monthlySold: 900,
      description: `${'Kemeja flanel katun adem, lebar dada 52 cm. '.repeat(10)}#kemejaflanel`,
    };

    const weak = { key: 'b', name: 'KEMEJA', detailedAt: 1, imageCount: 1, hasVideo: false, rating: 3.9, ratingCount: 2, stock: 0, monthlySold: 5, description: 'Hubungi 081234567890' };
    const report = buildListingDetailsReport([strong, weak, { key: 'c', name: 'Not loaded' }]);

    assert.equal(report.count, 2);
    assert.equal(report.videoShare, 50);
    assert.equal(report.hashtagShare, 50);
    assert.equal(report.contactShare, 50);
    assert.deepEqual(report.scoreBands.map((band) => [band.key, band.products, band.averageMonthlySold]), [['strong', 1, 900], ['fair', 0, null], ['weak', 1, 5]]);
    assert.equal(buildListingDetailsReport([{ key: 'x', name: 'x' }]), null);
  });
});
