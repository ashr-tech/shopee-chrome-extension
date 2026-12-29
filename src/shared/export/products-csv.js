import { monthlyRevenueOf } from '../analytics/market-report.js';
import { productUrl } from '../shopee/urls.js';
import { toCsv } from './csv.js';

const flag = (value) => (value == null ? null : value ? 1 : 0);
const isoDate = (timestamp) => (timestamp != null ? new Date(timestamp).toISOString() : null);

export function productsToCsv(rows, { host }) {
  const columns = [
    { header: 'position', read: (row) => (row.position != null ? row.position + 1 : null) },
    { header: 'ad', read: (row) => (row.position != null ? flag(row.ad) : null) },
    { header: 'item_id', read: (row) => row.item.itemId },
    { header: 'shop_id', read: (row) => row.item.shopId },
    { header: 'url', read: (row) => productUrl(host, row.item) },
    { header: 'name', read: (row) => row.item.name },
    { header: 'shop_name', read: (row) => row.shopName ?? row.item.shopName },
    { header: 'location', read: (row) => row.item.location },
    { header: 'currency', read: (row) => row.item.currency },
    { header: 'price', read: (row) => row.item.price },
    { header: 'price_min', read: (row) => row.item.priceMin },
    { header: 'price_max', read: (row) => row.item.priceMax },
    { header: 'price_before_discount', read: (row) => row.item.priceBeforeDiscount },
    { header: 'discount_percent', read: (row) => row.item.discountPercent },
    { header: 'monthly_sold', read: (row) => row.item.monthlySold },
    { header: 'est_monthly_revenue', read: (row) => monthlyRevenueOf(row.item) },
    { header: 'total_sold', read: (row) => row.item.historicalSold },
    { header: 'rating', read: (row) => row.item.rating },
    { header: 'rating_count', read: (row) => row.item.ratingCount },
    { header: 'likes', read: (row) => row.item.likes },
    { header: 'stock', read: (row) => row.item.stock },
    { header: 'listed_at', read: (row) => isoDate(row.item.createdAt) },
    { header: 'mall', read: (row) => flag(row.item.isMall) },
    { header: 'preferred', read: (row) => flag(row.item.isPreferred) },
    { header: 'free_shipping', read: (row) => flag(row.item.freeShipping) },
    { header: 'brand', read: (row) => row.item.brand },
    { header: 'category_id', read: (row) => row.item.categoryId },
  ];

  return toCsv(columns, rows);
}
