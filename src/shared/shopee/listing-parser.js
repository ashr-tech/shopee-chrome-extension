import { ListingKind } from '../constants.js';
import { flattenItemSource, itemKeyFromSource } from './item-parser.js';
import { findAll } from './json-walker.js';
import { normalizeKeyword } from './route-parser.js';
import { firstCount, isObject, readId, readNumber, readText } from './values.js';

const SEARCH_ITEMS_PATH = '/api/v4/search/search_items';
const SHOP_LISTING_PATH = /^\/api\/v4\/shop\/(search_items|rcmd_items|get_shop_tab|shop_page)/;
const RECOMMEND_PATH = /^\/api\/v4\/recommend\//;
const SHOP_SCENARIO = /shop/i;
const ITEM_LIST_KEYS = Object.freeze(['items', 'item']);
const FILTER_PARAM = /price|location|rating|official|mall|shipping|preferred|condition|facet|filter|service|brand|promotion/i;
const AD_ID_KEYS = Object.freeze(['adsid', 'ads_id', 'ad_id']);
const AD_FLAG_KEYS = Object.freeze(['is_ad', 'is_ads']);

export function describeListing(path, params) {
  if (path === SEARCH_ITEMS_PATH) {
    const keyword = String(params.keyword ?? '').trim();

    if (keyword) {
      return listingDescriptor(ListingKind.SEARCH, normalizeKeyword(keyword), params, keyword.replace(/\s+/g, ' '));
    }

    const matchId = readId(params, ['match_id']);

    if (!matchId) {
      return null;
    }

    const isShop = SHOP_SCENARIO.test(`${params.page_type ?? ''} ${params.scenario ?? ''}`);

    return listingDescriptor(isShop ? ListingKind.SHOP : ListingKind.CATEGORY, matchId, params);
  }

  if (SHOP_LISTING_PATH.test(path)) {
    const shopId = readId(params, ['shopid', 'shop_id']);

    return shopId ? listingDescriptor(ListingKind.SHOP, shopId, params) : null;
  }

  if (RECOMMEND_PATH.test(path)) {
    const categoryId = readId(params, ['catid', 'cat_id']);
    const shopId = readId(params, ['shopid', 'shop_id']);

    if (categoryId) {
      return listingDescriptor(ListingKind.CATEGORY, categoryId, params);
    }

    return shopId ? listingDescriptor(ListingKind.SHOP, shopId, params) : null;
  }

  return null;
}

export function listingOffset(params) {
  const offset = Number(params.newest ?? params.offset);

  if (Number.isFinite(offset) && offset >= 0) {
    return offset;
  }

  const page = Number(params.page);
  const limit = Number(params.limit);

  return Number.isFinite(page) && Number.isFinite(limit) && page >= 0 ? page * limit : 0;
}

export function readListingEntries(payload) {
  let best = null;

  for (const container of findAll(payload, isObject)) {
    for (const key of ITEM_LIST_KEYS) {
      const list = container[key];

      if (!Array.isArray(list)) {
        continue;
      }

      const entries = list.filter((entry) => itemKeyFromSource(entry) !== null);

      if (entries.length > 0 && (!best || entries.length > best.entries.length)) {
        best = { container, entries };
      }
    }
  }

  if (!best) {
    return { entries: [], totalCount: null, noMore: false };
  }

  return {
    entries: best.entries.map((entry, index) => {
      const sources = [entry, flattenItemSource(entry)];

      return {
        index,
        itemKey: itemKeyFromSource(entry),
        ad: sources.some(hasAdMarker),
        adKeyword: sources.map((source) => readText(source.ads_keyword)).find(Boolean) ?? null,
        trafficSource: sources.map((source) => readNumber(source.traffic_source)).find((value) => value !== null) ?? null,
      };
    }),
    totalCount: firstCount(best.container.total_count, payload.total_count, payload.data?.total_count),
    noMore: Boolean(best.container.nomore ?? payload.nomore ?? payload.data?.nomore),
  };
}

function hasAdMarker(source) {
  return readId(source, AD_ID_KEYS) !== null
    || AD_FLAG_KEYS.some((key) => source[key] === true)
    || readText(source.ads_keyword) !== null
    || isObject(source.ad_info);
}



function listingDescriptor(kind, key, params, keyword = null) {
  const sort = params.by ?? params.sort_by ?? null;
  const order = params.order ?? params.sort_type ?? null;
  const filters = Object.keys(params).filter((name) => FILTER_PARAM.test(name)).sort();
  const filterSignature = filters.map((name) => `${name}=${params[name]}`).join('&');

  return {
    listingKey: [kind, key, sort ?? '', order ?? '', filterSignature].join('|'),
    kind,
    key: String(key),
    keyword,
    sort: sort === null ? null : String(sort),
    order: order === null ? null : String(order),
    filtered: filters.length > 0,
  };
}
