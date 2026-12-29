import { analyzeDescription } from '../analytics/description-report.js';
import { assessListing } from '../analytics/listing-quality.js';
import { monthlyRevenueOf } from '../analytics/market-report.js';
import { productUrl } from '../shopee/urls.js';
import { toCsv } from './csv.js';

const flag = (value) => (value == null ? null : value ? 1 : 0);
const isoDate = (timestamp) => (timestamp != null ? new Date(timestamp).toISOString() : null);
const hasDetails = (row) => row.item.detailedAt != null;

export function productsToCsv(rows, { host }) {
  const columns = [
    { header: 'position', read: (row) => (row.position != null ? row.position + 1 : null) },
    { header: 'is_ad', read: (row) => (row.position != null ? flag(row.ad) : null) },
    { header: 'organic_rank', read: (row) => row.organicRank ?? null },
    { header: 'ad_keyword', read: (row) => row.adKeyword ?? null },
    { header: 'traffic_source', read: (row) => row.trafficSource ?? null },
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
    { header: 'details_loaded', read: (row) => (hasDetails(row) ? 1 : 0) },
    { header: 'quality_score', read: (row) => (hasDetails(row) ? row.qualityScore : null) },
    { header: 'category_path', read: (row) => row.item.categoryPath?.map((category) => category.name).join(' > ') ?? null },
    { header: 'image_count', read: (row) => row.item.imageCount },
    { header: 'has_video', read: (row) => flag(row.item.hasVideo) },
    { header: 'variation_groups', read: (row) => row.item.variations?.map((tier) => `${tier.name}: ${tier.options.join(', ')}`).join(' | ') ?? null },
    { header: 'variation_count', read: (row) => row.item.models?.length ?? null },
    { header: 'specifications', read: (row) => row.item.attributes?.map((attribute) => `${attribute.name}: ${attribute.value}`).join('; ') ?? null },
    { header: 'description_length', read: (row) => (row.item.description != null ? [...row.item.description].length : null) },
    { header: 'description', read: (row) => row.item.description },
  ];

  return toCsv(columns, rows.map((row) => ({ ...row, qualityScore: hasDetails(row) ? qualityScoreOf(row.item) : null })));
}

function qualityScoreOf(item) {
  return assessListing(item, { description: analyzeDescription(item.description, { title: item.name }) }).score;
}
