import { ListingSort, TrackedKind } from '../constants.js';
import { productUrl, searchUrl, shopUrl } from '../shopee/urls.js';
import { buildKeywordMetrics, organicRanking } from './keyword-report.js';

const MAX_RANKED_RESULTS = 100;
const RECORDED_SORTS = new Set([null, ListingSort.RELEVANCE]);

export function productSnapshot(item, region) {
  return {
    kind: TrackedKind.PRODUCT,
    key: item.key,
    name: item.name,
    url: productUrl(region.host, item),
    currency: item.currency ?? region.currency,
    metrics: {
      price: item.price,
      priceMin: item.priceMin,
      priceMax: item.priceMax,
      monthlySold: item.monthlySold,
      historicalSold: item.historicalSold,
      stock: item.stock,
      rating: item.rating,
      ratingCount: item.ratingCount,
      likes: item.likes,
    },
  };
}

export function shopSnapshot(shop, region) {
  return {
    kind: TrackedKind.SHOP,
    key: shop.shopId,
    name: shop.name ?? shop.username ?? shop.shopId,
    url: shopUrl(region.host, shop),
    currency: region.currency,
    metrics: {
      followers: shop.followers ?? null,
      productCount: shop.productCount ?? null,
      rating: shop.rating ?? null,
      ratingCount: shop.ratingCount ?? null,
      responseRate: shop.responseRate ?? null,
    },
  };
}

export function keywordSnapshot(listing, items, region) {
  if (listing.filtered || !RECORDED_SORTS.has(listing.sort)) {
    return null;
  }

  const metrics = buildKeywordMetrics({ listing, items });

  if (metrics.firstPage.products === 0) {
    return null;
  }

  return {
    kind: TrackedKind.KEYWORD,
    key: listing.key,
    name: metrics.keyword,
    url: searchUrl(region.host, metrics.keyword),
    currency: region.currency,
    metrics: {
      totalCount: metrics.totalCount,
      firstPageProducts: metrics.firstPage.products,
      firstPageSold: metrics.firstPage.monthlySold,
      firstPageRevenue: metrics.firstPage.revenue,
      averagePrice: metrics.firstPage.averagePrice,
      medianPrice: metrics.firstPage.medianPrice,
      adSlots: metrics.firstPage.ads,
      difficulty: metrics.difficulty.score,
      opportunity: metrics.opportunity.score,
    },
    ranking: organicRanking(metrics.rows).slice(0, MAX_RANKED_RESULTS),
  };
}

export function snapshotSignature(snapshot) {
  return JSON.stringify([snapshot.kind, snapshot.key, snapshot.metrics, snapshot.ranking?.map((entry) => entry.itemKey) ?? null]);
}
