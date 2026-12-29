import { parseJsonPayload } from '../shared/shopee/api-frames.js';
import { RecordKind, extractShopeeRecords } from '../shared/shopee/response-extractor.js';
import { normalizeKeyword } from '../shared/shopee/route-parser.js';
import { shopFromItem } from '../shared/shopee/shop-parser.js';
import { mergeRecords } from '../shared/shopee/values.js';

const MAX_ITEMS_IN_MEMORY = 20000;
const MAX_SHOPS_IN_MEMORY = 5000;
const MAX_RATINGS_IN_MEMORY = 20000;
const MAX_LISTINGS_IN_MEMORY = 200;
const MAX_ENTRIES_PER_LISTING = 3000;
const MAX_HINT_PREFIXES = 2000;
const MAX_HINTS_IN_STATE = 300;

export function listingScope(kind, key) {
  return `listing:${kind}:${key}`;
}

export function ratingScope(itemKey) {
  return `ratings:${itemKey}`;
}

export class PageSession {
  #items = new Map();
  #shops = new Map();
  #listings = new Map();
  #ratings = new Map();
  #ratingSummaries = new Map();
  #hints = new Map();
  #categories = new Map();
  #captureCounts = new Map();
  #responsesParsed = 0;
  #lastCaptureAt = null;
  #revision = 0;

  get revision() {
    return this.#revision;
  }

  ingestFrame({ request, text }) {
    const capturedAt = Date.now();
    const payload = parseJsonPayload(text);
    let changed = false;

    for (const record of extractShopeeRecords({ request, payload }, { capturedAt })) {
      changed = this.#applyRecord(record) || changed;
    }

    this.#responsesParsed += 1;

    if (changed) {
      this.#lastCaptureAt = capturedAt;
      this.#revision += 1;
    }

    return changed;
  }

  mergeExternal({ items = [], shops = [] }) {
    items.forEach((item) => this.#applyItem(item));
    shops.forEach((shop) => this.#applyShop(shop));

    const changed = items.length > 0 || shops.length > 0;

    if (changed) {
      this.#lastCaptureAt = Date.now();
      this.#revision += 1;
    }

    return changed;
  }

  listingFor(kind, keys) {
    let match = null;

    for (const listing of this.#listings.values()) {
      if (listing.kind === kind && keys.includes(listing.key) && (!match || listing.capturedAt > match.capturedAt)) {
        match = listing;
      }
    }

    return match ? serializeListing(match) : null;
  }

  latestListing(kind) {
    let match = null;

    for (const listing of this.#listings.values()) {
      if (listing.kind === kind && (!match || listing.capturedAt > match.capturedAt)) {
        match = listing;
      }
    }

    return match ? serializeListing(match) : null;
  }

  captureCount(scope) {
    return this.#captureCounts.get(scope) ?? 0;
  }

  collectedCount(scope) {
    if (scope.startsWith('ratings:')) {
      return this.ratingsFor(scope.slice('ratings:'.length)).length;
    }

    const keys = new Set();

    for (const listing of this.#listings.values()) {
      if (listingScope(listing.kind, listing.key) === scope) {
        listing.entries.forEach((entry) => keys.add(entry.itemKey));
      }
    }

    return keys.size;
  }

  item(key) {
    return this.#items.get(key) ?? null;
  }

  itemsByKeys(keys) {
    return [...new Set(keys)].map((key) => this.#items.get(key)).filter(Boolean);
  }

  itemsOfShop(shopId) {
    return [...this.#items.values()].filter((item) => item.shopId === shopId);
  }

  recentItems(limit) {
    return [...this.#items.values()].slice(-limit);
  }

  shop(shopId) {
    return this.#shops.get(shopId) ?? null;
  }

  shopByUsername(username) {
    const needle = String(username ?? '').toLowerCase();

    for (const shop of this.#shops.values()) {
      if (shop.username === needle) {
        return shop;
      }
    }

    return null;
  }

  shopsFor(shopIds) {
    return [...shopIds].map((shopId) => this.#shops.get(shopId)).filter(Boolean);
  }

  ratingsFor(itemKey) {
    return [...this.#ratings.values()].filter((rating) => rating.itemKey === itemKey);
  }

  ratingSummaryFor(itemKey) {
    return this.#ratingSummaries.get(itemKey) ?? null;
  }

  hints() {
    return [...this.#hints.values()]
      .sort((left, right) => right.capturedAt - left.capturedAt)
      .slice(0, MAX_HINTS_IN_STATE);
  }

  hintsFor(prefix) {
    return this.#hints.get(normalizeKeyword(prefix)) ?? null;
  }

  categoryNames(categoryIds) {
    return [...new Set(categoryIds)]
      .filter((categoryId) => this.#categories.has(categoryId))
      .map((categoryId) => [categoryId, this.#categories.get(categoryId)]);
  }

  stats() {
    return {
      itemsInMemory: this.#items.size,
      shopsInMemory: this.#shops.size,
      ratingsInMemory: this.#ratings.size,
      responsesParsed: this.#responsesParsed,
      lastCaptureAt: this.#lastCaptureAt,
    };
  }

  reset() {
    this.#items.clear();
    this.#shops.clear();
    this.#listings.clear();
    this.#ratings.clear();
    this.#ratingSummaries.clear();
    this.#hints.clear();
    this.#captureCounts.clear();
    this.#lastCaptureAt = null;
    this.#revision += 1;
  }

  #applyRecord(record) {
    switch (record.kind) {
      case RecordKind.ITEM:
        return this.#applyItem(record.item);

      case RecordKind.SHOP:
        return this.#applyShop(record.shop);

      case RecordKind.LISTING:
        return this.#applyListing(record);

      case RecordKind.RATING:
        return this.#applyRating(record.rating);

      case RecordKind.RATING_PAGE:
        this.#countCapture(ratingScope(record.itemKey));

        return true;

      case RecordKind.RATING_SUMMARY:
        this.#ratingSummaries.set(record.itemKey, record.summary);

        return true;

      case RecordKind.HINTS:
        return this.#applyHints(record);

      case RecordKind.CATEGORY:
        this.#categories.set(record.category.id, record.category.name);

        return false;

      default:
        return false;
    }
  }

  #applyItem(incoming) {
    const existing = this.#items.get(incoming.key);

    if (!existing) {
      evictOldest(this.#items, MAX_ITEMS_IN_MEMORY);
    }

    this.#items.set(incoming.key, existing ? mergeRecords(existing, incoming) : incoming);

    for (const category of incoming.categoryPath ?? []) {
      this.#categories.set(category.id, category.name);
    }

    const shop = this.#shops.get(incoming.shopId);

    if (!shop) {
      evictOldest(this.#shops, MAX_SHOPS_IN_MEMORY);
    }

    this.#shops.set(incoming.shopId, shop ? mergeRecords(shopFromItem(incoming), shop) : shopFromItem(incoming));

    return true;
  }

  #applyShop(incoming) {
    const existing = this.#shops.get(incoming.shopId);

    if (!existing) {
      evictOldest(this.#shops, MAX_SHOPS_IN_MEMORY);
    }

    this.#shops.set(incoming.shopId, existing ? mergeRecords(existing, incoming) : incoming);

    return true;
  }

  #applyListing(record) {
    const { descriptor } = record;
    const existing = this.#listings.get(descriptor.listingKey);

    if (!existing) {
      evictOldest(this.#listings, MAX_LISTINGS_IN_MEMORY);
    }

    const listing = existing ?? { ...descriptor, entries: new Map(), totalCount: null, noMore: false, capturedAt: record.capturedAt };

    for (const entry of record.entries) {
      if (listing.entries.size < MAX_ENTRIES_PER_LISTING || listing.entries.has(entry.position)) {
        listing.entries.set(entry.position, entry);
      }
    }

    listing.totalCount = record.totalCount ?? listing.totalCount;
    listing.noMore = record.noMore;
    listing.capturedAt = record.capturedAt;

    this.#listings.set(descriptor.listingKey, listing);
    this.#countCapture(listingScope(descriptor.kind, descriptor.key));

    return true;
  }

  #applyRating(incoming) {
    if (!this.#ratings.has(incoming.id)) {
      evictOldest(this.#ratings, MAX_RATINGS_IN_MEMORY);
    }

    this.#ratings.set(incoming.id, incoming);

    return true;
  }

  #applyHints(record) {
    const prefix = normalizeKeyword(record.prefix);

    if (!this.#hints.has(prefix)) {
      evictOldest(this.#hints, MAX_HINT_PREFIXES);
    }

    this.#hints.set(prefix, { prefix, suggestions: record.suggestions, capturedAt: record.capturedAt });

    return true;
  }

  #countCapture(scope) {
    this.#captureCounts.set(scope, this.captureCount(scope) + 1);
  }
}

function evictOldest(map, limit) {
  if (map.size >= limit) {
    map.delete(map.keys().next().value);
  }
}

function serializeListing(listing) {
  return {
    listingKey: listing.listingKey,
    kind: listing.kind,
    key: listing.key,
    keyword: listing.keyword,
    sort: listing.sort,
    order: listing.order,
    filtered: listing.filtered,
    totalCount: listing.totalCount,
    noMore: listing.noMore,
    capturedAt: listing.capturedAt,
    entries: [...listing.entries.values()].sort((left, right) => left.position - right.position),
  };
}
