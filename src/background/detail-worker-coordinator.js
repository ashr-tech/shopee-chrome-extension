import { DetailRunStopReason, MessageType } from '../shared/constants.js';
import { productUrl } from '../shared/shopee/urls.js';

const BLOCKED_AFTER_FAILURES = 3;
const NO_TASK = Object.freeze({ task: null });

export class DetailWorkerCoordinator {
  #store;
  #tabs;
  #windows;
  #now;
  #queue = Promise.resolve();

  constructor({ store, tabs, windows, now = Date.now }) {
    this.#store = store;
    this.#tabs = tabs;
    this.#windows = windows;
    this.#now = now;
  }

  begin(originTabId, { targets, host }) {
    return this.#serialize(async () => {
      if (!Array.isArray(targets) || targets.length === 0 || !host) {
        return { ok: false };
      }

      const existing = await this.#store.loadRun(originTabId);

      if (existing) {
        await this.#close(existing);
      }

      const window = await this.#windows.create({ url: productUrl(host, targets[0]), state: 'minimized', focused: false });
      const workerTabId = window.tabs?.[0]?.id;

      if (workerTabId == null) {
        await this.#windows.remove(window.id).catch(() => {});

        return { ok: false };
      }

      await this.#store.saveRun({
        originTabId,
        workerTabId,
        windowId: window.id,
        host,
        queue: targets,
        index: 0,
        loaded: 0,
        failedInRow: 0,
        startedAt: this.#now(),
      });

      return { ok: true };
    });
  }

  claim(workerTabId) {
    return this.#serialize(async () => {
      const run = await this.#store.loadRunForWorker(workerTabId);

      if (!run || run.workerTabId !== workerTabId) {
        return NO_TASK;
      }

      return { task: { itemKey: run.queue[run.index].itemKey, position: run.index + 1, count: run.queue.length } };
    });
  }

  complete(workerTabId, { item = null, shop = null, loaded = false, verification = false }) {
    return this.#serialize(async () => {
      const run = await this.#store.loadRunForWorker(workerTabId);

      if (!run || run.workerTabId !== workerTabId) {
        return { ok: false };
      }

      if (verification) {
        await this.#finish(run, DetailRunStopReason.VERIFICATION);

        return { ok: true };
      }

      const delivered = await this.#tabs
        .sendMessage(run.originTabId, { type: MessageType.DETAIL_RESULT, item, shop, loaded: Boolean(loaded) })
        .then(() => true, () => false);

      if (!delivered) {
        await this.#close(run);

        return { ok: false };
      }

      const next = {
        ...run,
        index: run.index + 1,
        loaded: run.loaded + (loaded ? 1 : 0),
        failedInRow: loaded ? 0 : run.failedInRow + 1,
      };

      if (next.loaded === 0 && next.failedInRow >= BLOCKED_AFTER_FAILURES) {
        await this.#finish(next, DetailRunStopReason.BLOCKED);

        return { ok: true };
      }

      if (next.index >= next.queue.length) {
        await this.#finish(next, DetailRunStopReason.COMPLETED);

        return { ok: true };
      }

      await this.#store.saveRun(next);
      await this.#tabs.update(workerTabId, { url: productUrl(next.host, next.queue[next.index]) });

      return { ok: true };
    });
  }

  cancel(originTabId) {
    return this.#serialize(async () => {
      const run = await this.#store.loadRun(originTabId);

      if (run) {
        await this.#close(run);
      }

      return { ok: true };
    });
  }

  handleTabRemoved(tabId) {
    return this.#serialize(async () => {
      const originRun = await this.#store.loadRun(tabId);

      if (originRun) {
        await this.#close(originRun);

        return;
      }

      const workerRun = await this.#store.loadRunForWorker(tabId);

      if (workerRun?.workerTabId === tabId) {
        await this.#finish(workerRun, DetailRunStopReason.WINDOW_CLOSED);
      }
    });
  }

  async #finish(run, stopReason) {
    await this.#close(run);
    await this.#tabs.sendMessage(run.originTabId, { type: MessageType.DETAIL_WORKER_FINISHED, stopReason }).catch(() => {});
  }

  async #close(run) {
    await this.#store.clear(run);
    await this.#windows.remove(run.windowId).catch(() => {});
  }

  #serialize(task) {
    const next = this.#queue.catch(() => {}).then(task);

    this.#queue = next.catch(() => {});

    return next;
  }
}
