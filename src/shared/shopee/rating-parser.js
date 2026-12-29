import { firstCount, isObject, itemKeyOf, readCount, readId, readText, readTimestamp } from './values.js';

const RATING_ID_KEYS = Object.freeze(['cmtid', 'comment_id']);
const TAG_TEXT_KEYS = Object.freeze(['tag_description', 'description', 'text', 'name']);
const MAX_TAGS = 10;

export function isRatingLike(value) {
  return isObject(value) && readId(value, RATING_ID_KEYS) !== null && 'rating_star' in value;
}

export function parseRating(value, { capturedAt, fallbackShopId = null, fallbackItemId = null }) {
  const id = readId(value, RATING_ID_KEYS);
  const product = Array.isArray(value.product_items) && isObject(value.product_items[0]) ? value.product_items[0] : null;
  const itemId = readId(value, ['itemid', 'item_id']) ?? readId(product, ['itemid', 'item_id']) ?? fallbackItemId;
  const shopId = readId(value, ['shopid', 'shop_id']) ?? readId(product, ['shopid', 'shop_id']) ?? fallbackShopId;
  const stars = readCount(value.rating_star);

  if (!id || !itemId || !shopId || !(stars >= 1 && stars <= 5)) {
    return null;
  }

  const reply = isObject(value.ItemRatingReply) ? value.ItemRatingReply : isObject(value.reply) ? value.reply : null;

  return {
    id,
    itemKey: itemKeyOf(shopId, itemId),
    stars,
    text: readText(value.comment) ?? '',
    createdAt: readTimestamp(value.ctime),
    author: value.anonymous ? null : readText(value.author_username),
    variation: readText(product?.model_name),
    mediaCount: listLength(value.images) + listLength(value.videos),
    likes: readCount(value.like_count) ?? 0,
    tags: readTags(value),
    reply: readText(reply?.comment),
    repliedAt: readTimestamp(reply?.ctime),
    capturedAt,
  };
}

export function isRatingSummaryLike(value) {
  return isObject(value) && Array.isArray(value.rating_count) && ('rating_total' in value || 'rcount_with_context' in value);
}

export function parseRatingSummary(value) {
  const counts = value.rating_count.map((count) => readCount(count) ?? 0);
  const stars = counts.length >= 6 ? counts.slice(1, 6) : counts.slice(0, 5);

  if (stars.length !== 5) {
    return null;
  }

  return {
    total: firstCount(value.rating_total) ?? stars.reduce((total, count) => total + count, 0),
    counts: stars,
    withText: readCount(value.rcount_with_context),
    withMedia: firstCount(value.rcount_with_image, value.rcount_with_media),
  };
}

function readTags(value) {
  const source = [...asList(value.tags), ...asList(value.template_tags)];
  const tags = new Set();

  for (const tag of source) {
    const text = typeof tag === 'string' ? readText(tag) : TAG_TEXT_KEYS.map((key) => readText(tag?.[key])).find(Boolean);

    if (text) {
      tags.add(text);
    }
  }

  return [...tags].slice(0, MAX_TAGS);
}

function asList(value) {
  return Array.isArray(value) ? value : [];
}

function listLength(value) {
  return Array.isArray(value) ? value.length : 0;
}
