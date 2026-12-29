import { requestParams, requestPath } from './api-frames.js';
import { parseCategories } from './category-parser.js';
import { parseHints } from './hint-parser.js';
import { detailItemSource, isDetailContainer, isItemLike, parseItem } from './item-parser.js';
import { findAll, findFirst } from './json-walker.js';
import { describeListing, listingOffset, readListingEntries } from './listing-parser.js';
import { isRatingLike, isRatingSummaryLike, parseRating, parseRatingSummary } from './rating-parser.js';
import { isShopLike, parseShop } from './shop-parser.js';
import { itemKeyOf, readId } from './values.js';

export const RecordKind = Object.freeze({
  ITEM: 'item',
  SHOP: 'shop',
  LISTING: 'listing',
  RATING: 'rating',
  RATING_PAGE: 'rating-page',
  RATING_SUMMARY: 'rating-summary',
  HINTS: 'hints',
  CATEGORY: 'category',
});

const HINT_PATH = /^\/api\/v4\/search\/search_hint/;
const CATEGORY_TREE_PATH = /^\/api\/v4\/pages\/get_category_tree/;
const RATINGS_PATH = /\/get_ratings/;

export function extractShopeeRecords({ request, payload }, { capturedAt }) {
  if (!payload) {
    return [];
  }

  const path = requestPath(request);
  const params = requestParams(request);

  if (HINT_PATH.test(path)) {
    return hintRecords(payload, params, capturedAt);
  }

  if (CATEGORY_TREE_PATH.test(path)) {
    return parseCategories(payload).map((category) => ({ kind: RecordKind.CATEGORY, category }));
  }

  if (RATINGS_PATH.test(path)) {
    return ratingRecords(payload, params, capturedAt);
  }

  return catalogRecords(payload, path, params, capturedAt);
}

function hintRecords(payload, params, capturedAt) {
  const prefix = String(params.keyword ?? '').trim();

  return prefix ? [{ kind: RecordKind.HINTS, prefix, suggestions: parseHints(payload), capturedAt }] : [];
}

function ratingRecords(payload, params, capturedAt) {
  const shopId = readId(params, ['shopid', 'shop_id']);
  const itemId = readId(params, ['itemid', 'item_id']);
  const context = { capturedAt, fallbackShopId: shopId, fallbackItemId: itemId };

  const records = findAll(payload, isRatingLike)
    .map((value) => parseRating(value, context))
    .filter(Boolean)
    .map((rating) => ({ kind: RecordKind.RATING, rating }));

  if (!shopId || !itemId) {
    return records;
  }

  const itemKey = itemKeyOf(shopId, itemId);
  const summarySource = findFirst(payload, isRatingSummaryLike);
  const summary = summarySource ? parseRatingSummary(summarySource) : null;

  records.push({ kind: RecordKind.RATING_PAGE, itemKey, count: records.length, capturedAt });

  if (summary) {
    records.push({ kind: RecordKind.RATING_SUMMARY, itemKey, summary });
  }

  return records;
}

function catalogRecords(payload, path, params, capturedAt) {
  const context = { capturedAt };
  const records = [];

  for (const container of findAll(payload, isDetailContainer)) {
    const item = parseItem(detailItemSource(container), context);

    if (item) {
      records.push({ kind: RecordKind.ITEM, item: { ...item, detailedAt: capturedAt } });
    }
  }

  for (const value of findAll(payload, isItemLike)) {
    const item = parseItem(value, context);

    if (item) {
      records.push({ kind: RecordKind.ITEM, item });
    }
  }

  for (const value of findAll(payload, isShopLike)) {
    const shop = parseShop(value, context);

    if (shop) {
      records.push({ kind: RecordKind.SHOP, shop });
    }
  }

  const descriptor = describeListing(path, params);

  if (descriptor) {
    const { entries, totalCount, noMore } = readListingEntries(payload);
    const offset = listingOffset(params);

    records.push({
      kind: RecordKind.LISTING,
      descriptor,
      totalCount,
      noMore,
      entries: entries.map((entry) => ({
        position: offset + entry.index,
        itemKey: entry.itemKey,
        ad: entry.ad,
        adKeyword: entry.adKeyword,
        trafficSource: entry.trafficSource,
      })),
      capturedAt,
    });
  }

  return records;
}
