import { TrackedKind } from '../constants.js';
import { toDayKey } from '../time.js';

export const ENTITY_INDEX_KEY = 'entities';

const HISTORY_KEY_PREFIX = 'history:';
const MAX_POINTS_PER_ENTITY = 730;
const MAX_UNTRACKED_ENTITIES = 500;

export function entityKeyOf(kind, key) {
  return `${kind}:${key}`;
}

export function historyKeyFor(entityKey) {
  return `${HISTORY_KEY_PREFIX}${entityKey}`;
}

export class HistoryStore {
  #storage;
  #writeQueue = Promise.resolve();

  constructor(storage = chrome.storage.local) {
    this.#storage = storage;
  }

  record(snapshot, recordedAt = Date.now()) {
    return this.#enqueue(() => this.#writeSnapshot(snapshot, recordedAt));
  }

  setTracked(entity, tracked, changedAt = Date.now()) {
    return this.#enqueue(() => this.#writeTracked(entity, tracked, changedAt));
  }

  async load(entityKey) {
    const key = historyKeyFor(entityKey);
    const stored = await this.#storage.get(key);

    return stored[key] ?? [];
  }

  async listEntities() {
    const stored = await this.#storage.get(ENTITY_INDEX_KEY);

    return Object.values(stored[ENTITY_INDEX_KEY] ?? {}).sort((left, right) => right.lastSeenAt - left.lastSeenAt);
  }

  #enqueue(task) {
    const write = this.#writeQueue.then(task);

    this.#writeQueue = write.catch((error) => {
      console.error('[Shopee Analytics] Could not save history.', error);
    });

    return write;
  }

  async #writeSnapshot(snapshot, recordedAt) {
    if (!snapshot?.kind || !snapshot.key || !snapshot.metrics) {
      return;
    }

    const entityKey = entityKeyOf(snapshot.kind, snapshot.key);
    const historyKey = historyKeyFor(entityKey);
    const stored = await this.#storage.get([historyKey, ENTITY_INDEX_KEY]);
    const index = { ...(stored[ENTITY_INDEX_KEY] ?? {}) };
    const day = toDayKey(recordedAt);
    const point = { day, recordedAt, ...snapshot.metrics };

    if (snapshot.kind === TrackedKind.KEYWORD && Array.isArray(snapshot.ranking)) {
      point.ranks = rankTrackedEntities(snapshot.ranking, index);
    }

    const points = (stored[historyKey] ?? []).filter((existing) => existing.day !== day);
    points.push(point);
    points.sort((left, right) => left.day.localeCompare(right.day));

    const kept = points.slice(-MAX_POINTS_PER_ENTITY);
    const existing = index[entityKey];

    index[entityKey] = {
      entityKey,
      kind: snapshot.kind,
      key: snapshot.key,
      name: snapshot.name ?? existing?.name ?? snapshot.key,
      url: snapshot.url ?? existing?.url ?? null,
      currency: snapshot.currency ?? existing?.currency ?? null,
      tracked: existing?.tracked ?? false,
      trackedAt: existing?.trackedAt ?? null,
      firstSeenAt: existing?.firstSeenAt ?? recordedAt,
      lastSeenAt: recordedAt,
      first: kept[0],
      latest: point,
      days: kept.length,
    };

    const evicted = evictUntracked(index);

    await this.#storage.set({ [historyKey]: kept, [ENTITY_INDEX_KEY]: index });

    if (evicted.length > 0) {
      await this.#storage.remove(evicted.map(historyKeyFor));
    }
  }

  async #writeTracked(entity, tracked, changedAt) {
    if (!entity?.kind || !entity.key) {
      return;
    }

    const entityKey = entityKeyOf(entity.kind, entity.key);
    const stored = await this.#storage.get(ENTITY_INDEX_KEY);
    const index = { ...(stored[ENTITY_INDEX_KEY] ?? {}) };
    const existing = index[entityKey];

    index[entityKey] = {
      entityKey,
      kind: entity.kind,
      key: entity.key,
      firstSeenAt: changedAt,
      lastSeenAt: changedAt,
      first: null,
      latest: null,
      days: 0,
      ...existing,
      name: entity.name ?? existing?.name ?? entity.key,
      url: entity.url ?? existing?.url ?? null,
      tracked,
      trackedAt: tracked ? existing?.trackedAt ?? changedAt : null,
    };

    await this.#storage.set({ [ENTITY_INDEX_KEY]: index });
  }
}

function rankTrackedEntities(ranking, index) {
  const ranks = {};

  for (const entity of Object.values(index)) {
    if (!entity.tracked) {
      continue;
    }

    const match = entity.kind === TrackedKind.PRODUCT
      ? ranking.find((entry) => entry.itemKey === entity.key)
      : entity.kind === TrackedKind.SHOP
        ? ranking.find((entry) => entry.shopId === entity.key)
        : null;

    if (match) {
      ranks[entity.entityKey] = match.rank;
    }
  }

  return ranks;
}

function evictUntracked(index) {
  const untracked = Object.values(index)
    .filter((entity) => !entity.tracked)
    .sort((left, right) => left.lastSeenAt - right.lastSeenAt);

  const evicted = untracked.slice(0, Math.max(0, untracked.length - MAX_UNTRACKED_ENTITIES)).map((entity) => entity.entityKey);

  evicted.forEach((entityKey) => delete index[entityKey]);

  return evicted;
}
