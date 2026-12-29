import { RouteKind } from '../constants.js';
import { regionForHost } from './regions.js';

const OTHER_ROUTE = Object.freeze({ kind: RouteKind.OTHER, key: null });

const PRODUCT_SLUG = /-i\.(\d+)\.(\d+)$/;
const CATEGORY_SLUG = /-cat\.(\d+(?:\.\d+)*)$/;
const NUMERIC = /^\d+$/;
const USERNAME = /^[a-z0-9][a-z0-9._-]{1,63}$/;

const RESERVED_ROOT_SEGMENTS = new Set([
  'account', 'ads', 'affiliate', 'api', 'blog', 'brands', 'buyer', 'campaign', 'careers', 'cart', 'categories', 'category',
  'chat', 'checkout', 'coins', 'collections', 'daily_discover', 'deals', 'docs', 'download', 'event', 'events', 'events3',
  'favorites', 'feed', 'find_similar_products', 'flash_deals', 'flash_sale', 'food', 'games', 'help', 'inbox', 'legal',
  'likes', 'live', 'login', 'lp', 'm', 'mall', 'me', 'mobile', 'notifications', 'official-shops', 'order', 'orders', 'pay',
  'policies', 'product', 'promo', 'purchase', 'search', 'seller', 'shop', 'shopee-coins', 'shopeefood', 'shopeepay',
  'signup', 'similar_products', 'sitemap', 'supermarket', 'top_products', 'trending', 'universal-link', 'user', 'verify',
  'video', 'voucher', 'vouchers', 'wallet', 'web',
]);

export function parseShopeeRoute(href) {
  const url = toShopeeUrl(href);

  if (!url) {
    return OTHER_ROUTE;
  }

  const segments = pathSegments(url);
  const [first, second, third] = segments;
  const last = segments.at(-1) ?? '';

  if (first === 'search' && segments.length === 1) {
    return searchRoute(url.searchParams.get('keyword'));
  }

  if (first === 'product' && NUMERIC.test(second ?? '') && NUMERIC.test(third ?? '')) {
    return productRoute(second, third);
  }

  if (segments.length === 3 && NUMERIC.test(second) && NUMERIC.test(third) && !RESERVED_ROOT_SEGMENTS.has(first)) {
    return productRoute(second, third);
  }

  const productMatch = PRODUCT_SLUG.exec(last);

  if (productMatch) {
    return productRoute(productMatch[1], productMatch[2]);
  }

  const categoryMatch = CATEGORY_SLUG.exec(last);

  if (categoryMatch) {
    const categoryIds = categoryMatch[1].split('.');

    return { kind: RouteKind.CATEGORY, key: categoryIds.at(-1), categoryIds };
  }

  if (first === 'shop' && NUMERIC.test(second ?? '')) {
    return { kind: RouteKind.SHOP, key: second, shopId: second, username: null };
  }

  if (segments.length === 1 && !RESERVED_ROOT_SEGMENTS.has(first) && !NUMERIC.test(first) && USERNAME.test(first)) {
    return { kind: RouteKind.SHOP, key: first, shopId: null, username: first };
  }

  return OTHER_ROUTE;
}

export function normalizeKeyword(keyword) {
  return String(keyword ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function searchRoute(rawKeyword) {
  const keyword = String(rawKeyword ?? '').trim().replace(/\s+/g, ' ');

  return keyword ? { kind: RouteKind.SEARCH, key: normalizeKeyword(keyword), keyword } : OTHER_ROUTE;
}

function productRoute(shopId, itemId) {
  return { kind: RouteKind.PRODUCT, key: `${shopId}.${itemId}`, shopId, itemId };
}

function toShopeeUrl(href) {
  try {
    const url = new URL(href);

    return regionForHost(url.hostname) ? url : null;
  } catch {
    return null;
  }
}

function pathSegments(url) {
  return url.pathname
    .split('/')
    .filter(Boolean)
    .map((segment) => safeDecode(segment).toLowerCase());
}

function safeDecode(segment) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}
