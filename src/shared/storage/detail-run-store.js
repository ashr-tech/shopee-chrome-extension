const RUN_KEY_PREFIX = 'detailRun:';
const WORKER_KEY_PREFIX = 'detailWorker:';

function runKeyFor(originTabId) {
  return `${RUN_KEY_PREFIX}${originTabId}`;
}

function workerKeyFor(workerTabId) {
  return `${WORKER_KEY_PREFIX}${workerTabId}`;
}

export class DetailRunStore {
  #storage;

  constructor(storage = chrome.storage.session) {
    this.#storage = storage;
  }

  async loadRun(originTabId) {
    const key = runKeyFor(originTabId);
    const stored = await this.#storage.get(key);

    return stored[key] ?? null;
  }

  async loadRunForWorker(workerTabId) {
    const key = workerKeyFor(workerTabId);
    const stored = await this.#storage.get(key);

    return stored[key] == null ? null : this.loadRun(stored[key]);
  }

  async saveRun(run) {
    await this.#storage.set({
      [runKeyFor(run.originTabId)]: run,
      [workerKeyFor(run.workerTabId)]: run.originTabId,
    });
  }

  async clear(run) {
    await this.#storage.remove([runKeyFor(run.originTabId), workerKeyFor(run.workerTabId)]);
  }
}
