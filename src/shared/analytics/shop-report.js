import { DAY_MS } from '../time.js';
import { groupReport, listingAgeDays, monthlyRevenueOf } from './market-report.js';
import { groupBy, mean, percentOf, sum } from './stats.js';

const NEW_PRODUCT_DAYS = 30;

export function buildShopRanking({ items, shops, entries = [] }) {
  const shopsById = new Map(shops.map((shop) => [shop.shopId, shop]));
  const totalSold = sum(items.map((item) => item.monthlySold));
  const totalRevenue = sum(items.map(monthlyRevenueOf));
  const bestPositions = new Map();

  for (const entry of entries) {
    const shopId = entry.itemKey.split('.')[0];

    if (!bestPositions.has(shopId) || entry.position < bestPositions.get(shopId)) {
      bestPositions.set(shopId, entry.position);
    }
  }

  const rows = [...groupBy(items, (item) => item.shopId)]
    .map(([shopId, members]) => {
      const shop = shopsById.get(shopId) ?? {};
      const monthlySold = sum(members.map((item) => item.monthlySold));
      const revenue = sum(members.map(monthlyRevenueOf));

      return {
        shopId,
        name: shop.name ?? members.find((item) => item.shopName)?.shopName ?? null,
        username: shop.username ?? null,
        isMall: shop.isMall ?? members.some((item) => item.isMall),
        isPreferred: shop.isPreferred ?? members.some((item) => item.isPreferred),
        location: shop.location ?? members.find((item) => item.location)?.location ?? null,
        followers: shop.followers ?? null,
        rating: shop.rating ?? null,
        products: members.length,
        monthlySold,
        revenue,
        salesShare: percentOf(monthlySold, totalSold),
        revenueShare: percentOf(revenue, totalRevenue),
        averagePrice: mean(members.map((item) => item.price)),
        averageRating: mean(members.filter((item) => item.ratingCount > 0).map((item) => item.rating)),
        bestPosition: bestPositions.has(shopId) ? bestPositions.get(shopId) + 1 : null,
      };
    })
    .sort((left, right) => right.revenue - left.revenue || right.monthlySold - left.monthlySold || right.products - left.products);

  return {
    rows,
    shopCount: rows.length,
    mallShops: rows.filter((row) => row.isMall).length,
    topShare: rows.length > 0 ? rows[0].revenueShare : null,
    averageProducts: mean(rows.map((row) => row.products)),
  };
}

export function buildShopReport({ shop, items, now = Date.now() }) {
  const ratingTotal = shop.ratingCount ?? 0;

  return {
    ageDays: shop.createdAt != null ? Math.max(0, (now - shop.createdAt) / DAY_MS) : null,
    lastActiveDays: shop.lastActiveAt != null ? Math.max(0, (now - shop.lastActiveAt) / DAY_MS) : null,
    ratingShares: ratingTotal > 0
      ? {
        good: percentOf(shop.ratingGood ?? 0, ratingTotal),
        normal: percentOf(shop.ratingNormal ?? 0, ratingTotal),
        bad: percentOf(shop.ratingBad ?? 0, ratingTotal),
      }
      : null,
    newProducts: items.filter((item) => item.createdAt != null && listingAgeDays(item, now) <= NEW_PRODUCT_DAYS).length,
    soldOut: items.filter((item) => item.stock === 0).length,
    categories: groupReport(items, (item) => item.categoryId),
    collectedShare: shop.productCount > 0 ? percentOf(items.length, shop.productCount) : null,
  };
}
