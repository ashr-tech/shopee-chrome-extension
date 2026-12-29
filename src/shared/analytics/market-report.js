import { DAY_MS } from '../time.js';
import { bandIndex, buildBands, groupBy, mean, median, percentOf, quantile, sum } from './stats.js';

export const AgeBucket = Object.freeze({
  MONTH: 'month',
  QUARTER: 'quarter',
  HALF_YEAR: 'half-year',
  YEAR: 'year',
  TWO_YEARS: 'two-years',
  OLDER: 'older',
});

export const RatingBucket = Object.freeze({
  TOP: 'top',
  GREAT: 'great',
  GOOD: 'good',
  LOW: 'low',
  UNRATED: 'unrated',
});

export const SegmentKey = Object.freeze({
  MALL: 'mall',
  PREFERRED: 'preferred',
  DISCOUNT: 'discount',
  FREE_SHIPPING: 'free-shipping',
  VIDEO: 'video',
});

export const NEW_LISTING_DAYS = 90;

const TOP_LIMIT = 10;
const GROUP_LIMIT = 10;
const MIN_SEGMENT_SIZE = 2;
const MIN_SWEET_SPOT_SHARE = 0.05;

const AGE_BUCKETS = Object.freeze([
  { key: AgeBucket.MONTH, maxDays: 30 },
  { key: AgeBucket.QUARTER, maxDays: 90 },
  { key: AgeBucket.HALF_YEAR, maxDays: 180 },
  { key: AgeBucket.YEAR, maxDays: 365 },
  { key: AgeBucket.TWO_YEARS, maxDays: 730 },
  { key: AgeBucket.OLDER, maxDays: Infinity },
]);

const RATING_BUCKETS = Object.freeze([
  { key: RatingBucket.TOP, min: 4.8 },
  { key: RatingBucket.GREAT, min: 4.5 },
  { key: RatingBucket.GOOD, min: 4 },
  { key: RatingBucket.LOW, min: 0 },
]);

const SEGMENTS = Object.freeze([
  { key: SegmentKey.MALL, test: (item) => item.isMall },
  { key: SegmentKey.PREFERRED, test: (item) => item.isPreferred },
  { key: SegmentKey.DISCOUNT, test: (item) => (item.discountPercent == null ? null : item.discountPercent > 0) },
  { key: SegmentKey.FREE_SHIPPING, test: (item) => item.freeShipping },
  { key: SegmentKey.VIDEO, test: (item) => item.hasVideo },
]);

export function monthlyRevenueOf(item) {
  return item.monthlySold != null && item.price != null ? item.monthlySold * item.price : null;
}

export function listingAgeDays(item, now) {
  return item.createdAt != null ? Math.max(0, (now - item.createdAt) / DAY_MS) : null;
}

export function dailySalesSinceListing(item, now) {
  const ageDays = listingAgeDays(item, now);

  return item.historicalSold != null && ageDays != null ? item.historicalSold / Math.max(1, ageDays) : null;
}

export function buildMarketReport({ items, entries = [], now = Date.now() }) {
  const priced = items.filter((item) => item.price != null);
  const prices = priced.map((item) => item.price);
  const count = (test) => items.filter(test).length;
  const dated = items.filter((item) => item.createdAt != null);

  return {
    productCount: items.length,
    measured: {
      sales: count((item) => item.monthlySold != null),
      priced: priced.length,
      dated: dated.length,
    },
    totals: {
      monthlySold: sum(items.map((item) => item.monthlySold)),
      revenue: sum(items.map(monthlyRevenueOf)),
      historicalSold: sum(items.map((item) => item.historicalSold)),
      ratings: sum(items.map((item) => item.ratingCount)),
      likes: sum(items.map((item) => item.likes)),
    },
    prices: {
      average: mean(prices),
      median: median(prices),
      min: prices.length > 0 ? Math.min(...prices) : null,
      max: prices.length > 0 ? Math.max(...prices) : null,
      p25: quantile(prices, 0.25),
      p75: quantile(prices, 0.75),
    },
    averageMonthlySold: mean(items.map((item) => item.monthlySold)),
    averageRating: mean(items.filter((item) => item.rating != null && item.ratingCount > 0).map((item) => item.rating)),
    averageDiscount: mean(items.map((item) => item.discountPercent).filter((value) => value > 0)),
    shares: {
      mall: percentOf(count((item) => item.isMall), items.length),
      preferred: percentOf(count((item) => item.isPreferred), items.length),
      freeShipping: percentOf(count((item) => item.freeShipping), items.length),
      discounted: percentOf(count((item) => item.discountPercent > 0), items.length),
      newListings: percentOf(count((item) => listingAgeDays(item, now) <= NEW_LISTING_DAYS && item.createdAt != null), dated.length),
      ads: entries.length > 0 ? percentOf(entries.filter((entry) => entry.ad).length, entries.length) : null,
    },
    priceBands: priceBandReport(priced),
    concentration: concentrationReport(items),
    highlights: highlightReport(items, now),
    topProducts: [...items].filter((item) => item.monthlySold > 0).sort(bySalesThenRevenue).slice(0, TOP_LIMIT),
    ageBuckets: ageReport(items, now),
    ratingBuckets: ratingReport(items),
    locations: groupReport(items, (item) => item.location),
    brands: groupReport(items, (item) => item.brand),
    segments: segmentReport(items),
  };
}

export function groupReport(items, keyOf, limit = GROUP_LIMIT) {
  const totalSold = sum(items.map((item) => item.monthlySold));

  return [...groupBy(items, keyOf)]
    .map(([name, members]) => {
      const monthlySold = sum(members.map((item) => item.monthlySold));

      return {
        name,
        products: members.length,
        monthlySold,
        revenue: sum(members.map(monthlyRevenueOf)),
        share: percentOf(members.length, items.length),
        salesShare: percentOf(monthlySold, totalSold),
      };
    })
    .sort((left, right) => right.monthlySold - left.monthlySold || right.products - left.products)
    .slice(0, limit);
}

function priceBandReport(pricedItems) {
  const bands = buildBands(pricedItems.map((item) => item.price));

  if (bands.length === 0) {
    return { bands: [], sweetSpotIndex: null };
  }

  const rows = bands.map((band) => ({ ...band, products: 0, monthlySold: 0, revenue: 0, salesPerProduct: null }));

  for (const item of pricedItems) {
    const row = rows[bandIndex(bands, item.price)];

    row.products += 1;
    row.monthlySold += item.monthlySold ?? 0;
    row.revenue += monthlyRevenueOf(item) ?? 0;
  }

  rows.forEach((row) => {
    row.salesPerProduct = row.products > 0 ? row.monthlySold / row.products : null;
  });

  const minimum = Math.max(MIN_SEGMENT_SIZE, Math.ceil(pricedItems.length * MIN_SWEET_SPOT_SHARE));
  let sweetSpotIndex = null;

  rows.forEach((row, index) => {
    if (row.products >= minimum && row.salesPerProduct > 0 && (sweetSpotIndex === null || row.salesPerProduct > rows[sweetSpotIndex].salesPerProduct)) {
      sweetSpotIndex = index;
    }
  });

  return { bands: rows, sweetSpotIndex };
}

function concentrationReport(items) {
  const totalSold = sum(items.map((item) => item.monthlySold));
  const ranked = [...items].sort(bySalesThenRevenue);
  const shopSales = [...groupBy(items, (item) => item.shopId).values()].map((members) => sum(members.map((item) => item.monthlySold)));
  const shopShares = shopSales.map((sold) => percentOf(sold, totalSold) ?? 0);

  return {
    top10Share: percentOf(sum(ranked.slice(0, TOP_LIMIT).map((item) => item.monthlySold)), totalSold),
    topShopShare: shopShares.length > 0 && totalSold > 0 ? Math.max(...shopShares) : null,
    shopCount: shopSales.length,
    hhi: totalSold > 0 ? Math.round(shopShares.reduce((total, share) => total + share ** 2, 0)) : null,
  };
}

function highlightReport(items, now) {
  const maxBy = (candidates, valueOf) => candidates.reduce((best, item) => {
    const value = valueOf(item);

    return value != null && value > 0 && (best === null || value > valueOf(best)) ? item : best;
  }, null);

  return {
    bestSeller: maxBy(items, (item) => item.monthlySold),
    topRevenue: maxBy(items, monthlyRevenueOf),
    rising: maxBy(items.filter((item) => item.createdAt != null && listingAgeDays(item, now) <= NEW_LISTING_DAYS), (item) => item.monthlySold),
    mostReviewed: maxBy(items, (item) => item.ratingCount),
  };
}

function ageReport(items, now) {
  const rows = AGE_BUCKETS.map((bucket) => ({ key: bucket.key, products: 0, monthlySold: 0, averageMonthlySold: null }));

  for (const item of items) {
    const ageDays = listingAgeDays(item, now);

    if (ageDays === null) {
      continue;
    }

    const row = rows[AGE_BUCKETS.findIndex((bucket) => ageDays <= bucket.maxDays)];

    row.products += 1;
    row.monthlySold += item.monthlySold ?? 0;
  }

  return rows.map((row) => ({ ...row, averageMonthlySold: row.products > 0 ? row.monthlySold / row.products : null }));
}

function ratingReport(items) {
  const rows = [...RATING_BUCKETS, { key: RatingBucket.UNRATED }].map((bucket) => ({ key: bucket.key, products: 0, monthlySold: 0 }));

  for (const item of items) {
    const index = item.rating != null && item.ratingCount > 0
      ? RATING_BUCKETS.findIndex((bucket) => item.rating >= bucket.min)
      : RATING_BUCKETS.length;

    rows[index].products += 1;
    rows[index].monthlySold += item.monthlySold ?? 0;
  }

  return rows;
}

function segmentReport(items) {
  return SEGMENTS.flatMap((segment) => {
    const known = items.filter((item) => segment.test(item) != null);
    const inside = known.filter((item) => segment.test(item));
    const outside = known.filter((item) => !segment.test(item));

    if (inside.length < MIN_SEGMENT_SIZE || outside.length < MIN_SEGMENT_SIZE) {
      return [];
    }

    return [{
      key: segment.key,
      inside: { products: inside.length, averageMonthlySold: mean(inside.map((item) => item.monthlySold)) },
      outside: { products: outside.length, averageMonthlySold: mean(outside.map((item) => item.monthlySold)) },
    }];
  });
}

function bySalesThenRevenue(left, right) {
  return (right.monthlySold ?? -1) - (left.monthlySold ?? -1) || (monthlyRevenueOf(right) ?? 0) - (monthlyRevenueOf(left) ?? 0);
}
