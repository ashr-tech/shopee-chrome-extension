import { ITEM_ID_KEYS, SHOP_ID_KEYS } from './item-parser.js';
import { isObject, readCount, readFlag, readId, readNumber, readText, readTimestamp } from './values.js';

const SHOP_SIGNAL_KEYS = Object.freeze(['follower_count', 'account', 'item_count', 'response_rate', 'rating_good']);

export function isShopLike(value) {
  return isObject(value)
    && readId(value, SHOP_ID_KEYS) !== null
    && readId(value, ITEM_ID_KEYS) === null
    && SHOP_SIGNAL_KEYS.some((key) => key in value)
    && (readText(value.name) ?? readText(value.shop_name) ?? readText(value.account?.username)) !== null;
}

export function parseShop(value, { capturedAt }) {
  const shopId = readId(value, SHOP_ID_KEYS);

  if (!shopId) {
    return null;
  }

  const username = readText(value.account?.username) ?? readText(value.username);
  const ratingGood = readCount(value.rating_good);
  const ratingNormal = readCount(value.rating_normal);
  const ratingBad = readCount(value.rating_bad);
  const ratingParts = [ratingGood, ratingNormal, ratingBad].filter((count) => count !== null);
  const rating = readNumber(value.rating_star);

  return {
    shopId,
    username: username ? username.toLowerCase() : null,
    name: readText(value.name) ?? readText(value.shop_name) ?? username,
    followers: readCount(value.follower_count),
    productCount: readCount(value.item_count),
    rating: rating !== null && rating > 0 ? rating : null,
    ratingCount: ratingParts.length > 0 ? ratingParts.reduce((total, count) => total + count, 0) : null,
    ratingGood,
    ratingNormal,
    ratingBad,
    responseRate: readNumber(value.response_rate),
    responseTimeSeconds: readCount(value.response_time),
    createdAt: readTimestamp(value.ctime),
    lastActiveAt: readTimestamp(value.last_active_time),
    location: readText(value.shop_location) ?? readText(value.place),
    isMall: readFlag(value, ['is_official_shop', 'is_mall']),
    isPreferred: readFlag(value, ['is_preferred_plus_seller', 'is_shopee_verified', 'shopee_verified']),
    portrait: readText(value.account?.portrait) ?? readText(value.portrait),
    capturedAt,
  };
}

export function shopFromItem(item) {
  return {
    shopId: item.shopId,
    username: null,
    name: item.shopName,
    location: item.location,
    isMall: item.isMall,
    isPreferred: item.isPreferred,
    capturedAt: item.capturedAt,
  };
}
