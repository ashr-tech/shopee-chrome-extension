import { barList } from '../charts/bar-list.js';
import { chartCard } from '../charts/chart-card.js';
import { dataTable } from '../charts/data-table.js';
import { formatAge, formatCount, formatDate, formatMoney, formatPercent, formatRating, formatSignedCount, pluralize } from '../utils/format.js';
import { notice, sectionHeading, statGrid, statTile } from './components.js';
import { historyLineCard } from './history-charts.js';
import { groupCard, highlightsCard, listingDetailsCards, priceBandsCard, topProductsCard } from './market-cards.js';

const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_MINUTE = 60;

export function shopView({ report, tabState, history, categories, context }) {
  const shop = tabState.shop;
  const shopReport = report.shopReport;
  const market = report.market;
  const currency = context.region.currency;

  return [
    statGrid(
      statTile({ value: formatCount(shop.followers), label: 'Followers' }),
      statTile({ value: formatCount(shop.productCount), label: 'Products' }),
      statTile({ value: shop.rating != null ? `★ ${formatRating(shop.rating)}` : '–', label: 'Shop rating', note: shop.ratingCount != null ? `${formatCount(shop.ratingCount)} ratings` : null }),
      statTile({ value: formatPercent(shop.responseRate), label: 'Chat reply rate', note: responseTimeText(shop.responseTimeSeconds) }),
      statTile({ value: formatAge(shopReport.ageDays), label: 'On Shopee', note: shop.createdAt != null ? `Since ${formatDate(shop.createdAt)}` : null }),
      shopReport.lastActiveDays != null
        ? statTile({ value: shopReport.lastActiveDays < 1 ? 'Today' : `${formatAge(shopReport.lastActiveDays)} ago`, label: 'Last active' })
        : null,
    ),
    ratingSplitCard(shopReport.ratingShares, shop),
    sectionHeading('Products collected'),
    market.productCount === 0
      ? notice('Open the shop’s product list, or use Load more pages, to analyze its products.')
      : [
        statGrid(
          statTile({
            value: formatCount(market.productCount),
            label: 'Products collected',
            note: shopReport.collectedShare != null ? `${formatPercent(shopReport.collectedShare)} of the shop` : null,
          }),
          statTile({ value: formatCount(market.totals.monthlySold), label: 'Sold in 30 days' }),
          statTile({ value: formatMoney(market.totals.revenue, currency, { compact: true }), label: 'Revenue in 30 days', note: 'Estimated' }),
          statTile({ value: formatMoney(market.prices.median, currency, { compact: true }), label: 'Median price' }),
          statTile({ value: formatCount(market.totals.historicalSold), label: 'Sold all time' }),
          statTile({ value: formatCount(shopReport.newProducts), label: 'Listed in 30 days' }),
          statTile({ value: formatCount(shopReport.soldOut), label: 'Sold out' }),
        ),
        highlightsCard({ highlights: market.highlights, context }),
        topProductsCard({ products: market.topProducts, currency, id: 'shop-top-products', title: 'Best sellers' }),
        priceBandsCard({ priceBands: market.priceBands, currency, id: 'shop-price-bands' }),
        listingDetailsCards(report.listingDetails),
        groupCard({
          id: 'shop-categories',
          title: 'Categories',
          subtitle: 'Categories of the collected products, by units sold',
          groups: shopReport.categories,
          nameOf: (group) => categories.get(group.name) ?? `Category ${group.name}`,
        }),
      ],
    historyCards(history),
  ];
}

function ratingSplitCard(ratingShares, shop) {
  if (!ratingShares) {
    return null;
  }

  const rows = [
    { label: 'Good', share: ratingShares.good, count: shop.ratingGood },
    { label: 'Average', share: ratingShares.normal, count: shop.ratingNormal },
    { label: 'Bad', share: ratingShares.bad, count: shop.ratingBad },
  ];

  return chartCard({
    id: 'shop-rating-split',
    title: 'Shop ratings',
    subtitle: `${formatCount(shop.ratingCount)} ratings across all products`,
    renderChart: () => barList({
      ariaLabel: 'Shop ratings',
      items: rows.map((row) => ({
        label: row.label,
        value: row.share ?? 0,
        valueText: `${formatPercent(row.share)} • ${formatCount(row.count)}`,
        tooltip: { value: formatPercent(row.share), label: row.label, details: [pluralize(row.count ?? 0, 'rating')] },
      })),
    }),
    renderTable: () => dataTable({
      caption: 'Shop ratings',
      columns: [{ label: 'Rating' }, { label: 'Share', numeric: true }, { label: 'Ratings', numeric: true }],
      rows: rows.map((row) => [row.label, formatPercent(row.share), formatCount(row.count)]),
    }),
  });
}

function historyCards(history) {
  if (history.length < 2) {
    return notice('This shop’s followers, products and ratings are saved once a day when you open it. Come back on another day to see how it grows.');
  }

  return [
    historyLineCard({
      id: 'shop-followers-history',
      title: 'Followers over time',
      points: history,
      read: (point) => point.followers,
      format: formatCount,
      formatChange: formatSignedCount,
    }),
    historyLineCard({
      id: 'shop-ratings-history',
      title: 'Ratings over time',
      subtitle: 'New ratings follow completed orders',
      points: history,
      read: (point) => point.ratingCount,
      format: formatCount,
      formatChange: formatSignedCount,
    }),
    historyLineCard({
      id: 'shop-products-history',
      title: 'Products over time',
      points: history,
      read: (point) => point.productCount,
      format: formatCount,
      formatChange: formatSignedCount,
    }),
  ];
}

function responseTimeText(seconds) {
  if (seconds == null || seconds <= 0) {
    return null;
  }

  if (seconds < SECONDS_PER_HOUR) {
    return `Replies within ${Math.max(1, Math.round(seconds / SECONDS_PER_MINUTE))} min`;
  }

  return `Replies within ${Math.round(seconds / SECONDS_PER_HOUR)} h`;
}
